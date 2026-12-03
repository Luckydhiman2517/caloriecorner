/**
 * ErrorBoundary: a screen that fails to draw shows "Something went wrong"
 * with "Try again" instead of closing the app, and "Try again" draws it afresh.
 */
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import { ErrorBoundary } from '../src/components';

let shouldThrow = true;
function Flaky() {
  if (shouldThrow) {
    throw new Error('boom');
  }
  return <Text>Home screen</Text>;
}

const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root
    .findAll(n => typeof n.props.children === 'string')
    .map(n => n.props.children as string);

test('shows the fallback, then recovers on "Try again"', async () => {
  const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(
      <ErrorBoundary>
        <Flaky />
      </ErrorBoundary>,
    );
  });
  expect(texts(r)).toContain('Something went wrong');
  expect(texts(r)).not.toContain('Home screen');

  shouldThrow = false;
  const retry = r.root.find(
    n => n.props.accessibilityLabel === 'Try again' || n.props.label === 'Try again',
  );
  await act(async () => {
    retry.props.onPress();
  });
  expect(texts(r)).toContain('Home screen');
  expect(texts(r)).not.toContain('Something went wrong');
  quiet.mockRestore();
});
