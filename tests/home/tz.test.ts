describe('jest time zone', () => {
  it('runs in a zone with daylight saving, so week arithmetic is tested across a clock change', () => {
    expect(new Date(2026, 0, 8, 12).getTimezoneOffset()).not.toBe(new Date(2026, 6, 8, 12).getTimezoneOffset());
  });
});
