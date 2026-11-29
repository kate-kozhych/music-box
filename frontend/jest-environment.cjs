const { TestEnvironment } = require("jest-environment-jsdom");

class BrowserRequest extends Request {
  constructor(input, init) {
    super(typeof input === "string" ? new URL(input, "http://localhost") : input, init);
  }
}

class TestBroadcastChannel extends BroadcastChannel {
  constructor(name) {
    super(name);
    this.unref();
  }
}

module.exports = class JsdomFetchEnvironment extends TestEnvironment {
  async setup() {
    await super.setup();
    Object.assign(this.global, {
      fetch,
      Headers,
      Response,
      Request: BrowserRequest,
      AbortController,
      AbortSignal,
      BroadcastChannel: TestBroadcastChannel,
      TextEncoder,
      TextDecoder,
    });
  }
};
