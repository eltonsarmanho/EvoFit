// A zone with daylight saving, so date arithmetic that assumes 24 h days fails (tests/home/week.test.ts).
// Set here, in the real process: the test sandbox cannot change the zone of the workers it runs in.
module.exports = async () => {
  process.env.TZ = 'America/New_York';
};
