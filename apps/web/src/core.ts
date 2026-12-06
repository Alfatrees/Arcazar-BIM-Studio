/**
 * The link to the Rust core. This is the only module that imports the WebAssembly build.
 * The rest of the web application calls the core through what is exported here.
 */
import init, { helloValue } from "./wasm/core_hello.js";

/** The functions of the core that the web application may call. */
export interface Core {
  /** The fixed value of `core-hello`. It has no unit and cannot fail. */
  helloValue(): number;
}

/**
 * Loads the core. In the browser the WebAssembly file is fetched from the server.
 * A test passes the bytes of the file instead.
 */
export async function loadCore(bytes?: BufferSource): Promise<Core> {
  await init(bytes === undefined ? undefined : { module_or_path: bytes });
  return { helloValue };
}
