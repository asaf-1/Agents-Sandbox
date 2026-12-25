// Node's file reader, and the TypeScript compiler with the names of its
// settings (since TypeScript 7 they are no longer in "typescript" itself).
const fs = require("fs");
const { API } = require("typescript/sync");
const {
  ModuleKind,
  ModuleResolutionKind,
  ScriptTarget,
} = require("typescript/proto");

// Teach require() to load .ts files, unless something already does.
if (!require.extensions[".ts"]) {
  // One compiler for every file; it ends with this program.
  const compiler = new API();

  // Each .ts file is compiled to plain CommonJS JavaScript as it loads.
  require.extensions[".ts"] = function registerTsRuntime(module, filename) {
    // Read the file and compile it with the settings the repo's code expects.
    const source = fs.readFileSync(filename, "utf8");
    const output = compiler.transpileModule(source, {
      compilerOptions: {
        allowSyntheticDefaultImports: true,
        esModuleInterop: true,
        module: ModuleKind.CommonJS,
        moduleResolution: ModuleResolutionKind.Bundler,
        target: ScriptTarget.ES2022,
      },
      fileName: filename,
    });

    // Run the compiled code as that module.
    module._compile(output.outputText, filename);
  };
}
