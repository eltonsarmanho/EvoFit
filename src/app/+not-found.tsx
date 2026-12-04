import { Redirect } from 'expo-router';

// SPEC_DEVIATION: this file is not listed in T30 "Where". Stack.Protected does not cover the built-in
// unmatched-route screen (it renders outside the guarded groups), so a deep link to a path that does not
// exist would show it instead of the login (AUTH-18). Redirecting to "/" lets the guards decide:
// login without a session, home with one.
// Reason: tasks.md T30 Done-when requires an unknown path to end at the login form.
export default function NotFoundRoute() {
  return <Redirect href="/" />;
}
