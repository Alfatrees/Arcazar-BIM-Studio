//! Evaluation: lazy `let` bindings, exact decimal arithmetic with units, and the listed
//! functions. This walks our own parsed expression tree (see `expr`): no code is loaded or
//! run, and only the listed functions can be called. Every arithmetic step is checked: an overflow is a fault, never a panic.

use super::expr::{Expr, Op};
use super::pack::{Pack, Rule, Table};
use super::value::{Unit, Val, show};
use rust_decimal::Decimal;
use rust_decimal::prelude::ToPrimitive;
use std::cell::{Cell, RefCell};
use std::collections::BTreeMap;

/// Deepest chain of rule references (`required_setback`) followed.
const MAX_DEPTH: usize = 8;

/// Most `let` bindings being worked out at once (a let using a let using …).
const MAX_OPEN_LETS: usize = 64;

/// Deepest evaluation, counted in steps across lets and rule references, so that no pack can
/// exhaust the stack. Measured 2026-12-20 on a 2 MB test-thread stack, debug build: 256 steps
/// hold and 512 overflow; 160 keeps a margin, and the deepest worked rule needs about 30.
const MAX_STEPS: usize = 160;

/// Why a value could not be had.
#[derive(Debug, Clone, PartialEq)]
pub enum Why {
    /// A fact is missing, by its path (`site.circle_rate`).
    Missing(String),
    /// The pack or the facts are faulty, in words.
    Fault(String),
}

type R = Result<Val, Why>;

fn fault<T>(s: impl Into<String>) -> Result<T, Why> {
    Err(Why::Fault(s.into()))
}

/// What one rule is evaluated against: the facts, the bound object and the rule's lets.
pub struct Env<'a> {
    pub pack: &'a Pack,
    pub rule: &'a Rule,
    pub facts: &'a BTreeMap<String, Val>,
    pub bound: Option<Val>,
    cache: RefCell<BTreeMap<String, Option<R>>>,
    open_lets: Cell<usize>,
    steps: Cell<usize>,
    depth: usize,
}

impl<'a> Env<'a> {
    pub fn new(
        pack: &'a Pack,
        rule: &'a Rule,
        facts: &'a BTreeMap<String, Val>,
        bound: Option<Val>,
        depth: usize,
    ) -> Self {
        Self {
            pack,
            rule,
            facts,
            bound,
            cache: RefCell::new(BTreeMap::new()),
            open_lets: Cell::new(0),
            steps: Cell::new(0),
            depth,
        }
    }

    /// Evaluates an expression with no local names.
    pub fn eval(&self, e: &Expr) -> R {
        self.ev(e, &mut Vec::new())
    }

    /// A `let` of the rule, evaluated once.
    pub fn binding(&self, name: &str) -> Option<R> {
        let (_, e) = self.rule.lets.iter().find(|(n, _)| n == name)?;
        if let Some(done) = self.cache.borrow().get(name) {
            return Some(
                done.clone()
                    .unwrap_or_else(|| fault(format!("{name} refers to itself"))),
            );
        }
        if self.open_lets.get() >= MAX_OPEN_LETS {
            return Some(fault("lets refer to each other too deeply"));
        }
        self.cache.borrow_mut().insert(name.to_string(), None);
        self.open_lets.set(self.open_lets.get() + 1);
        let r = self.eval(e);
        self.open_lets.set(self.open_lets.get() - 1);
        self.cache
            .borrow_mut()
            .insert(name.to_string(), Some(r.clone()));
        Some(r)
    }

    fn var(&self, name: &str, locals: &[(String, Val)]) -> R {
        if let Some((_, v)) = locals.iter().rev().find(|(n, _)| n == name) {
            return Ok(v.clone());
        }
        if let (Some(b), Some((var, _))) = (&self.bound, &self.rule.bind)
            && var == name
        {
            return Ok(b.clone());
        }
        if let Some(r) = self.binding(name) {
            return r;
        }
        if name == "table" {
            return Ok(Val::Map(
                self.pack
                    .tables
                    .keys()
                    .map(|k| (k.clone(), Val::Table(k.clone())))
                    .collect(),
            ));
        }
        self.facts
            .get(name)
            .cloned()
            .ok_or_else(|| Why::Missing(name.to_string()))
    }

    fn ev(&self, e: &Expr, locals: &mut Vec<(String, Val)>) -> R {
        if self.steps.get() >= MAX_STEPS {
            return fault("the rule is worked out too deeply");
        }
        self.steps.set(self.steps.get() + 1);
        let r = self.step(e, locals);
        self.steps.set(self.steps.get() - 1);
        r
    }

    fn step(&self, e: &Expr, locals: &mut Vec<(String, Val)>) -> R {
        match e {
            Expr::Num(d, u) => Ok(Val::Num(*d, *u)),
            Expr::Str(s) => Ok(Val::Str(s.clone())),
            Expr::Bool(b) => Ok(Val::Bool(*b)),
            Expr::List(v) => v
                .iter()
                .map(|x| self.ev(x, locals))
                .collect::<Result<_, _>>()
                .map(Val::List),
            Expr::Var(n) => self.var(n, locals),
            Expr::Member(o, f) => match self.ev(o, locals) {
                Err(Why::Missing(p)) => Err(Why::Missing(format!("{p}.{f}"))),
                Err(w) => Err(w),
                Ok(Val::Map(m)) => m
                    .get(f)
                    .cloned()
                    .ok_or_else(|| Why::Missing(format!("{}.{f}", path(o)))),
                Ok(v) => fault(format!("{} has no field {f}: it is {}", path(o), v.kind())),
            },
            Expr::Index(o, i) => {
                let (o, i) = (self.ev(o, locals)?, self.ev(i, locals)?);
                match (&o, &i) {
                    (Val::Map(m), Val::Str(k)) => m
                        .get(k)
                        .cloned()
                        .ok_or_else(|| Why::Fault(format!("there is no entry {k}"))),
                    (Val::List(l), Val::Num(n, u)) if *u == Unit::default() => {
                        (n.fract().is_zero())
                            .then(|| n.to_usize())
                            .flatten()
                            .and_then(|i| l.get(i).cloned())
                            .ok_or_else(|| Why::Fault(format!("there is no item {n}")))
                    }
                    _ => fault(format!("{} cannot be indexed by {}", o.kind(), i.kind())),
                }
            }
            Expr::Map(list, var, body) => {
                let Val::List(items) = self.ev(list, locals)? else {
                    return fault("map needs a list");
                };
                let mut out = Vec::with_capacity(items.len());
                for it in items {
                    locals.push((var.clone(), it));
                    let r = self.ev(body, locals);
                    locals.pop();
                    out.push(r?);
                }
                Ok(Val::List(out))
            }
            Expr::Not(x) => match self.ev(x, locals)? {
                Val::Bool(b) => Ok(Val::Bool(!b)),
                v => fault(format!("! needs true or false, not {}", v.kind())),
            },
            Expr::Neg(x) => match self.ev(x, locals)? {
                Val::Num(d, u) => Ok(Val::Num(-d, u)),
                v => fault(format!("- needs a number, not {}", v.kind())),
            },
            Expr::If(c, a, b) => match self.ev(c, locals)? {
                Val::Bool(true) => self.ev(a, locals),
                Val::Bool(false) => self.ev(b, locals),
                v => fault(format!("if needs true or false, not {}", v.kind())),
            },
            Expr::Bin(Op::And | Op::Or, a, b) => {
                let and = matches!(e, Expr::Bin(Op::And, ..));
                match self.ev(a, locals)? {
                    Val::Bool(x) if x != and => Ok(Val::Bool(x)),
                    Val::Bool(_) => match self.ev(b, locals)? {
                        Val::Bool(y) => Ok(Val::Bool(y)),
                        v => fault(format!("&& and || need true or false, not {}", v.kind())),
                    },
                    v => fault(format!("&& and || need true or false, not {}", v.kind())),
                }
            }
            Expr::Bin(op, a, b) => {
                let (a, b) = (self.ev(a, locals)?, self.ev(b, locals)?);
                binary(*op, &a, &b)
            }
            Expr::Call(f, args) => {
                let vals = args
                    .iter()
                    .map(|x| self.ev(x, locals))
                    .collect::<Result<Vec<_>, _>>()?;
                self.call(f, &vals)
            }
        }
    }

    fn call(&self, f: &str, a: &[Val]) -> R {
        match (f, a) {
            ("lookup", [Val::Table(t), Val::Num(x, u)]) => {
                let table = self.table(t)?;
                same_unit(table.key_unit, *u, t)?;
                table
                    .rows
                    .iter()
                    .find(|r| r.contains(*x))
                    .map(|r| Val::Map(r.cols.clone()))
                    .ok_or_else(|| {
                        Why::Fault(format!("no row of table {t} applies to {}", show(*x, *u)))
                    })
            }
            ("telescopic", [Val::Num(x, u), Val::Table(t)]) => {
                telescopic(self.table(t)?, t, *x, *u)
            }
            ("max" | "min", [Val::List(items)]) => {
                let mut best: Option<(Decimal, Unit)> = None;
                for it in items {
                    let Val::Num(d, u) = it else {
                        return fault(format!("{f} needs numbers, not {}", it.kind()));
                    };
                    best = Some(match best {
                        None => (*d, *u),
                        Some((b, bu)) => {
                            same_unit(bu, *u, f)?;
                            let pick = if f == "max" { *d > b } else { *d < b };
                            if pick { (*d, *u) } else { (b, bu) }
                        }
                    });
                }
                best.map(|(d, u)| Val::Num(d, u))
                    .ok_or_else(|| Why::Fault(format!("{f} of an empty list")))
            }
            ("required_setback", [Val::Str(rule), Val::Str(role)]) => self.required(rule, role),
            _ => fault(format!(
                "{f} cannot take {}",
                a.iter().map(Val::kind).collect::<Vec<_>>().join(", ")
            )),
        }
    }

    fn table(&self, t: &str) -> Result<&'a Table, Why> {
        self.pack
            .tables
            .get(t)
            .ok_or_else(|| Why::Fault(format!("there is no table {t}")))
    }

    /// The `required` binding of another rule for its bound object whose role is `role`.
    fn required(&self, id: &str, role: &str) -> R {
        if self.depth >= MAX_DEPTH {
            return fault("rules refer to each other too deeply");
        }
        let Some(rule) = self.pack.rules.iter().find(|r| r.id == id) else {
            return fault(format!("there is no rule {id}"));
        };
        let Some((_, within)) = &rule.bind else {
            return fault(format!("rule {id} is not bound to objects"));
        };
        // The count of open lets carries across rules, so a chain of references cannot
        // open more lets in total than one rule may.
        let outer = Env::new(self.pack, rule, self.facts, None, self.depth + 1);
        outer.open_lets.set(self.open_lets.get());
        outer.steps.set(self.steps.get());
        let Val::List(items) = outer.eval(within)? else {
            return fault(format!("rule {id} binds to something that is not a list"));
        };
        let Some(item) = items.into_iter().find(
            |i| matches!(i, Val::Map(m) if m.get("role") == Some(&Val::Str(role.to_string()))),
        ) else {
            return Err(Why::Missing(format!(
                "an object of rule {id} with role {role}"
            )));
        };
        let inner = Env::new(self.pack, rule, self.facts, Some(item), self.depth + 1);
        inner.open_lets.set(self.open_lets.get());
        inner.steps.set(self.steps.get());
        inner
            .binding("required")
            .unwrap_or_else(|| fault(format!("rule {id} has no binding named required")))
    }
}

/// The dotted path of a name or member chain, for messages.
pub fn path(e: &Expr) -> String {
    match e {
        Expr::Var(n) => n.clone(),
        Expr::Member(o, f) => format!("{}.{f}", path(o)),
        _ => "a value".into(),
    }
}

fn same_unit(a: Unit, b: Unit, at: &str) -> Result<(), Why> {
    if a == b {
        Ok(())
    } else {
        fault(format!("{at}: the units {a} and {b} do not match"))
    }
}

fn checked(d: Option<Decimal>, u: Option<Unit>) -> R {
    match (d, u) {
        (Some(d), Some(u)) => Ok(Val::Num(d, u)),
        _ => fault("the arithmetic overflows"),
    }
}

/// Applies a binary operator to two values.
pub fn binary(op: Op, a: &Val, b: &Val) -> R {
    use Val::{Bool, List, Num, Str};
    match (op, a, b) {
        (Op::Eq | Op::Ne, _, _) => {
            if let (Num(_, x), Num(_, y)) = (a, b) {
                same_unit(*x, *y, "comparison")?;
            }
            Ok(Bool((a == b) == (op == Op::Eq)))
        }
        (Op::In, x, List(l)) => Ok(Bool(l.contains(x))),
        (Op::Lt | Op::Le | Op::Gt | Op::Ge, Num(x, u), Num(y, v)) => {
            same_unit(*u, *v, "comparison")?;
            Ok(Bool(match op {
                Op::Lt => x < y,
                Op::Le => x <= y,
                Op::Gt => x > y,
                _ => x >= y,
            }))
        }
        (Op::Add | Op::Sub, Num(x, u), Num(y, v)) => {
            same_unit(*u, *v, "sum")?;
            let d = if op == Op::Add {
                x.checked_add(*y)
            } else {
                x.checked_sub(*y)
            };
            checked(d, Some(*u))
        }
        (Op::Mul, Num(x, u), Num(y, v)) => checked(x.checked_mul(*y), u.mul(*v)),
        (Op::Div, Num(x, u), Num(y, v)) => {
            if y.is_zero() {
                return fault("division by zero");
            }
            checked(x.checked_div(*y), u.div(*v))
        }
        (Op::Add, Str(x), Str(y)) => Ok(Str(format!("{x}{y}"))),
        _ => fault(format!("{op:?} cannot take {} and {}", a.kind(), b.kind())),
    }
}

/// Floor area by slices: each slab's ratio applies to the part of the plot within it,
/// counted from zero (UP bye-laws 2025 § 3.2.2: 280 m² gives 150 × 2.0 + 130 × 1.8).
fn telescopic(t: &Table, name: &str, x: Decimal, u: Unit) -> R {
    same_unit(t.key_unit, u, name)?;
    let Some(first) = t.rows.first() else {
        return fault(format!("table {name} has no rows"));
    };
    if !first.above_from(x) {
        return fault(format!("no row of table {name} applies to {}", show(x, u)));
    }
    let (mut sum, mut from, mut ratio_unit) = (Decimal::ZERO, Decimal::ZERO, None);
    for r in &t.rows {
        let [(_, Val::Num(ratio, ru))] = r.cols.iter().collect::<Vec<_>>()[..] else {
            return fault(format!(
                "telescopic needs one number column in table {name}"
            ));
        };
        if ratio_unit.is_some_and(|q| q != *ru) {
            return fault(format!("table {name}: the ratios have different units"));
        }
        ratio_unit = Some(*ru);
        let hi = r.to.map_or(x, |to| to.min(x));
        let slice = hi
            .checked_sub(from)
            .ok_or_else(|| Why::Fault("overflow".into()))?;
        if slice > Decimal::ZERO {
            let part = slice
                .checked_mul(*ratio)
                .ok_or_else(|| Why::Fault("overflow".into()))?;
            sum = sum
                .checked_add(part)
                .ok_or_else(|| Why::Fault("overflow".into()))?;
        }
        if r.contains(x) {
            return checked(Some(sum), u.mul(*ru));
        }
        from = r.to.unwrap_or(x);
    }
    fault(format!("no row of table {name} applies to {}", show(x, u)))
}
