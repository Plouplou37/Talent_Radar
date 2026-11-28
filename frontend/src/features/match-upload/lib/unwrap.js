/**
 * The body of an API answer, whether the call returns it or the axios
 * response around it.
 */
export const unwrap = result =>
  result &&
  typeof result === 'object' &&
  'data' in result &&
  'status' in result &&
  'config' in result
    ? result.data
    : result;
