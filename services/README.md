# services

The Python side: the server, the agents, the self-audit and the documents. It calls the Rust core and never calculates itself. Until B0.4 it holds one package, `hello`, which calls the core's entry point through its Python binding, `core-py`. The server arrives with B0.4.
