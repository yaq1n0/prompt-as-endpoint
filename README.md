# prompt-as-endpoint

Helper library for creating API endpoints that use LLMs to return schema-validated JSON responses.

## Quick Start

This requires Ollama to be running, the default model is `llama3.1:8b` but this can be changed in `demo/src/server.ts`.

```bash
npm install
npm run demo:dev
```

This starts the demo Hono server that talks to Ollama on the default port, then you can run one of the demo functions.

```bash
npm run demo greet
```

`demo/src/demo.ts` makes a call to the Hono server, making a call to Ollama, returning a typed response.

## Packages

- [`prompt-as-endpoint`](./packages/prompt-as-endpoint) - Main library
- [`demo`](./packages/demo) - Demo Client <-> Hono Server <-> Ollama

## License

MIT
