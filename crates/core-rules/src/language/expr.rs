//! Expressions of the rule language: a small subset of CEL with quantities (plan § 9.2).
//!
//! Grammar, lowest binding first: `if c then a else b`; `||`; `&&`; comparison
//! (`< <= > >= == != in`); `+ -`; `* /`; unary `! -`; member `.name`, index `[e]`,
//! `list.map(x, e)`; literals (numbers with an optional unit `m`, `m2` or `INR`, strings,
//! `true`, `false`, lists), names and calls of the listed functions.

use super::value::Unit;
use rust_decimal::Decimal;
use std::str::FromStr;

/// The functions an expression may call.
pub const FUNCTIONS: &[&str] = &["lookup", "telescopic", "max", "min", "required_setback"];

/// Units a literal may carry.
const LITERAL_UNITS: &[&str] = &["m", "m2", "INR"];

/// Deepest nesting the parser accepts, so no input can exhaust the stack.
const MAX_DEPTH: usize = 64;

/// A binary operator.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Op {
    Or,
    And,
    Lt,
    Le,
    Gt,
    Ge,
    Eq,
    Ne,
    In,
    Add,
    Sub,
    Mul,
    Div,
}

/// A parsed expression.
#[derive(Debug, Clone, PartialEq)]
pub enum Expr {
    Num(Decimal, Unit),
    Str(String),
    Bool(bool),
    List(Vec<Expr>),
    Var(String),
    Member(Box<Expr>, String),
    Index(Box<Expr>, Box<Expr>),
    Call(String, Vec<Expr>),
    /// `list.map(var, body)`.
    Map(Box<Expr>, String, Box<Expr>),
    Not(Box<Expr>),
    Neg(Box<Expr>),
    Bin(Op, Box<Expr>, Box<Expr>),
    If(Box<Expr>, Box<Expr>, Box<Expr>),
}

#[derive(Debug, Clone, PartialEq)]
enum Tok {
    Num(String),
    Ident(String),
    Str(String),
    Sym(&'static str),
}

const SYMBOLS: &[&str] = &[
    "<=", ">=", "==", "!=", "&&", "||", "(", ")", "[", "]", ",", ".", "+", "-", "*", "/", "<", ">",
    "!",
];

fn lex(src: &str) -> Result<Vec<Tok>, String> {
    let cs: Vec<char> = src.chars().collect();
    let (mut i, mut out) = (0, Vec::new());
    while i < cs.len() {
        let c = cs[i];
        if c.is_whitespace() {
            i += 1;
        } else if c.is_ascii_digit() {
            let s = i;
            while i < cs.len() && (cs[i].is_ascii_digit() || cs[i] == '.') {
                i += 1;
            }
            out.push(Tok::Num(cs[s..i].iter().collect()));
        } else if c.is_ascii_alphabetic() || c == '_' {
            let s = i;
            while i < cs.len() && (cs[i].is_ascii_alphanumeric() || cs[i] == '_') {
                i += 1;
            }
            out.push(Tok::Ident(cs[s..i].iter().collect()));
        } else if c == '"' {
            i += 1;
            let mut s = String::new();
            loop {
                match cs.get(i) {
                    None => return Err("a string is not closed".into()),
                    Some('"') => break,
                    Some('\\') if cs.get(i + 1) == Some(&'"') => {
                        s.push('"');
                        i += 1;
                    }
                    Some(&ch) => s.push(ch),
                }
                i += 1;
            }
            i += 1;
            out.push(Tok::Str(s));
        } else {
            let rest: String = cs[i..cs.len().min(i + 2)].iter().collect();
            let Some(sym) = SYMBOLS.iter().find(|s| rest.starts_with(**s)) else {
                return Err(format!("the character {c} is not part of the language"));
            };
            i += sym.len();
            out.push(Tok::Sym(sym));
        }
    }
    Ok(out)
}

struct Parser {
    toks: Vec<Tok>,
    at: usize,
    depth: usize,
}

/// Parses an expression.
///
/// # Errors
///
/// What is wrong, in words.
pub fn parse(src: &str) -> Result<Expr, String> {
    let mut p = Parser {
        toks: lex(src)?,
        at: 0,
        depth: 0,
    };
    let e = p.expr()?;
    match p.toks.get(p.at) {
        None => Ok(e),
        Some(t) => Err(format!("unexpected {t:?} after the end of the expression")),
    }
}

impl Parser {
    fn peek(&self) -> Option<&Tok> {
        self.toks.get(self.at)
    }
    fn sym(&mut self, s: &str) -> bool {
        if matches!(self.peek(), Some(Tok::Sym(x)) if *x == s) {
            self.at += 1;
            return true;
        }
        false
    }
    /// Counts one more level of the tree being built; chains of operators, members and
    /// indexes deepen the tree as much as brackets do.
    fn deeper(&mut self) -> Result<(), String> {
        self.depth += 1;
        if self.depth > MAX_DEPTH {
            return Err("the expression is nested or chained too deeply".into());
        }
        Ok(())
    }
    fn word(&mut self, w: &str) -> bool {
        if matches!(self.peek(), Some(Tok::Ident(x)) if x == w) {
            self.at += 1;
            return true;
        }
        false
    }
    fn need(&mut self, s: &str) -> Result<(), String> {
        if self.sym(s) {
            Ok(())
        } else {
            Err(format!("expected {s}"))
        }
    }
    fn ident(&mut self) -> Result<String, String> {
        match self.peek().cloned() {
            Some(Tok::Ident(x)) => {
                self.at += 1;
                Ok(x)
            }
            _ => Err("expected a name".into()),
        }
    }
    fn expr(&mut self) -> Result<Expr, String> {
        self.depth += 1;
        if self.depth > MAX_DEPTH {
            return Err("the expression is nested too deeply".into());
        }
        let e = if self.word("if") {
            let c = self.expr()?;
            if !self.word("then") {
                return Err("expected then".into());
            }
            let a = self.expr()?;
            if !self.word("else") {
                return Err("expected else".into());
            }
            let b = self.expr()?;
            Expr::If(Box::new(c), Box::new(a), Box::new(b))
        } else {
            self.or()?
        };
        self.depth -= 1;
        Ok(e)
    }
    fn or(&mut self) -> Result<Expr, String> {
        let base = self.depth;
        let r = (|| -> Result<Expr, String> {
            let mut l = self.and()?;
            while self.sym("||") {
                self.deeper()?;
                l = Expr::Bin(Op::Or, Box::new(l), Box::new(self.and()?));
            }
            Ok(l)
        })();
        self.depth = base;
        r
    }

    fn and(&mut self) -> Result<Expr, String> {
        let base = self.depth;
        let r = (|| -> Result<Expr, String> {
            let mut l = self.cmp()?;
            while self.sym("&&") {
                self.deeper()?;
                l = Expr::Bin(Op::And, Box::new(l), Box::new(self.cmp()?));
            }
            Ok(l)
        })();
        self.depth = base;
        r
    }

    fn cmp(&mut self) -> Result<Expr, String> {
        let l = self.add()?;
        let op = [
            ("<=", Op::Le),
            (">=", Op::Ge),
            ("==", Op::Eq),
            ("!=", Op::Ne),
            ("<", Op::Lt),
            (">", Op::Gt),
        ]
        .into_iter()
        .find(|(s, _)| self.sym(s))
        .map(|(_, o)| o)
        .or_else(|| self.word("in").then_some(Op::In));
        match op {
            Some(op) => Ok(Expr::Bin(op, Box::new(l), Box::new(self.add()?))),
            None => Ok(l),
        }
    }
    fn add(&mut self) -> Result<Expr, String> {
        let base = self.depth;
        let r = (|| -> Result<Expr, String> {
            let mut l = self.mul()?;
            loop {
                let op = if self.sym("+") {
                    Op::Add
                } else if self.sym("-") {
                    Op::Sub
                } else {
                    return Ok(l);
                };
                self.deeper()?;
                l = Expr::Bin(op, Box::new(l), Box::new(self.mul()?));
            }
        })();
        self.depth = base;
        r
    }

    fn mul(&mut self) -> Result<Expr, String> {
        let base = self.depth;
        let r = (|| -> Result<Expr, String> {
            let mut l = self.unary()?;
            loop {
                let op = if self.sym("*") {
                    Op::Mul
                } else if self.sym("/") {
                    Op::Div
                } else {
                    return Ok(l);
                };
                self.deeper()?;
                l = Expr::Bin(op, Box::new(l), Box::new(self.unary()?));
            }
        })();
        self.depth = base;
        r
    }

    fn unary(&mut self) -> Result<Expr, String> {
        self.depth += 1;
        if self.depth > MAX_DEPTH {
            return Err("the expression is nested too deeply".into());
        }
        let e = if self.sym("!") {
            Expr::Not(Box::new(self.unary()?))
        } else if self.sym("-") {
            Expr::Neg(Box::new(self.unary()?))
        } else {
            self.postfix()?
        };
        self.depth -= 1;
        Ok(e)
    }
    fn args(&mut self) -> Result<Vec<Expr>, String> {
        let mut v = Vec::new();
        if self.sym(")") {
            return Ok(v);
        }
        loop {
            v.push(self.expr()?);
            if self.sym(")") {
                return Ok(v);
            }
            self.need(",")?;
        }
    }
    fn postfix(&mut self) -> Result<Expr, String> {
        let base = self.depth;
        let r = (|| -> Result<Expr, String> {
            let mut e = self.primary()?;
            loop {
                if self.sym(".") {
                    self.deeper()?;
                    let name = self.ident()?;
                    if self.sym("(") {
                        if name != "map" {
                            return Err(format!("the method {name} is not part of the language"));
                        }
                        let var = self.ident()?;
                        self.need(",")?;
                        let body = self.expr()?;
                        self.need(")")?;
                        e = Expr::Map(Box::new(e), var, Box::new(body));
                    } else {
                        e = Expr::Member(Box::new(e), name);
                    }
                } else if self.sym("[") {
                    self.deeper()?;
                    let i = self.expr()?;
                    self.need("]")?;
                    e = Expr::Index(Box::new(e), Box::new(i));
                } else {
                    return Ok(e);
                }
            }
        })();
        self.depth = base;
        r
    }

    fn primary(&mut self) -> Result<Expr, String> {
        match self.peek().cloned() {
            Some(Tok::Num(n)) => {
                self.at += 1;
                let d = Decimal::from_str(&n).map_err(|_| format!("{n} is not a number"))?;
                let unit = match self.peek() {
                    Some(Tok::Ident(u)) if LITERAL_UNITS.contains(&u.as_str()) => {
                        let u = Unit::parse(u).unwrap_or_default();
                        self.at += 1;
                        u
                    }
                    _ => Unit::default(),
                };
                Ok(Expr::Num(d, unit))
            }
            Some(Tok::Str(s)) => {
                self.at += 1;
                Ok(Expr::Str(s))
            }
            Some(Tok::Ident(x)) => {
                self.at += 1;
                match x.as_str() {
                    "true" => Ok(Expr::Bool(true)),
                    "false" => Ok(Expr::Bool(false)),
                    "if" | "then" | "else" | "in" => Err(format!("unexpected {x}")),
                    _ if self.sym("(") => {
                        if !FUNCTIONS.contains(&x.as_str()) {
                            return Err(format!("the function {x} is not part of the language"));
                        }
                        Ok(Expr::Call(x, self.args()?))
                    }
                    _ => Ok(Expr::Var(x)),
                }
            }
            Some(Tok::Sym("(")) => {
                self.at += 1;
                let e = self.expr()?;
                self.need(")")?;
                Ok(e)
            }
            Some(Tok::Sym("[")) => {
                self.at += 1;
                let mut v = Vec::new();
                if !self.sym("]") {
                    loop {
                        v.push(self.expr()?);
                        if self.sym("]") {
                            break;
                        }
                        self.need(",")?;
                    }
                }
                Ok(Expr::List(v))
            }
            Some(t) => Err(format!("unexpected {t:?}")),
            None => Err("the expression ends too early".into()),
        }
    }
}

/// Every `table.NAME` an expression refers to.
pub fn tables(e: &Expr, out: &mut Vec<String>) {
    if let Expr::Member(o, name) = e
        && matches!(o.as_ref(), Expr::Var(v) if v == "table")
    {
        out.push(name.clone());
    }
    match e {
        Expr::List(v) | Expr::Call(_, v) => v.iter().for_each(|x| tables(x, out)),
        Expr::Member(o, _) | Expr::Not(o) | Expr::Neg(o) => tables(o, out),
        Expr::Index(a, b) | Expr::Bin(_, a, b) | Expr::Map(a, _, b) => {
            tables(a, out);
            tables(b, out);
        }
        Expr::If(a, b, c) => {
            tables(a, out);
            tables(b, out);
            tables(c, out);
        }
        Expr::Num(..) | Expr::Str(_) | Expr::Bool(_) | Expr::Var(_) => {}
    }
}
