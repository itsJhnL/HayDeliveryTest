/**
 * Road miles from the Williston store, by ZIP code.
 *
 * Sample data from the test brief, not real distances. A real build would
 * replace this lookup with the client's ZIP-to-zone list; the rules in
 * `rules.ts` only need a mileage, so nothing else has to change.
 */
export const ZIP_ROAD_MILES: Readonly<Record<string, number>> = {
  "32696": 3.0,
  "32621": 25.0,
  "32669": 25.1,
  "34470": 40.0,
  "32601": 40.1,
};
