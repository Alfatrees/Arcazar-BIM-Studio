# services

The Python side: the server, the agents, the self-audit and the documents. It calls the Rust core and never calculates itself. In B0.1 it holds one package, `hello`, which calls `core-hello` through its Python binding. The server arrives with B0.4.
