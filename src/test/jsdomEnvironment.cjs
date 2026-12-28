// jsdom omits some Node globals the app's dependencies rely on:
// fake-indexeddb needs structuredClone; react-router's data router needs the Fetch API
// (Request/Response/Headers), AbortController and TextEncoder/TextDecoder; reading backup files needs
// Blob.text(). The abort classes
// must come from Node too, or Node's Request rejects jsdom's AbortSignal.
const { TestEnvironment } = require('jest-environment-jsdom')

module.exports = class JsdomWithNodeGlobals extends TestEnvironment {
  async setup() {
    await super.setup()
    this.global.structuredClone ??= structuredClone
    this.global.TextEncoder ??= TextEncoder
    this.global.TextDecoder ??= TextDecoder
    this.global.Request = Request
    this.global.Response = Response
    this.global.Headers = Headers
    this.global.AbortController = AbortController
    this.global.AbortSignal = AbortSignal
    const { FileReader } = this.global
    this.global.Blob.prototype.text ??= function text() {
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(reader.error)
        reader.readAsText(this)
      })
    }
  }
}
