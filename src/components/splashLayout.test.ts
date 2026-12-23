import { fitSplashText } from './splashLayout'

describe('fitSplashText', () => {
  it('sizes the widest word ("Time", 2.15em of ink) to fill the width inside 16px gutters', () => {
    // 390 - 32 = 358px available.
    expect(fitSplashText(390, 844).fontSize).toBeCloseTo(358 / 2.15)
  })

  it('caps the size so all three lines fit on a short, wide screen', () => {
    // 85% of 600px tall, divided by 3 lines at line-height 1.25.
    expect(fitSplashText(1920, 600).fontSize).toBeCloseTo(136)
  })

  it("shifts each word left so its ink, not its advance box, is centered", () => {
    const [give, it, time] = fitSplashText(390, 844).lineOffsetsEm
    expect(give).toBeCloseTo(-0.0942, 3)
    expect(it).toBeCloseTo(-0.0589, 3)
    expect(time).toBeCloseTo(-0.0808, 3)
  })
})
