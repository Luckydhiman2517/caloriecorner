/**
 * @format
 * The Welcome photos change every 2 seconds and go round.
 */
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Dimensions, ScrollView } from 'react-native';
import { WelcomePhotos } from '../src/screens/onboarding/WelcomePhotos';

let mockFocused = true;
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useIsFocused: () => mockFocused,
}));

const { width } = Dimensions.get('window');

async function open() {
  const scrollTo = jest.fn();
  let app!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    app = ReactTestRenderer.create(<WelcomePhotos />);
  });
  const list = app.root.findByType(ScrollView);
  // The list's own ref, so the test sees where it's told to go.
  list.props.ref.current = { scrollTo };
  return {
    scrollTo,
    showing: () =>
      app.root.findAll(
        n => /^Photo \d of \d$/.test(n.props.accessibilityLabel ?? ''),
      )[0].props.accessibilityLabel,
    scrolledTo: (x: number) =>
      act(() => list.props.onScroll({ nativeEvent: { contentOffset: { x } } })),
    drag: (on: boolean) =>
      act(() => (on ? list.props.onScrollBeginDrag() : list.props.onScrollEndDrag())),
    wait: (ms: number) => act(() => jest.advanceTimersByTime(ms)),
    close: () => act(() => app.unmount()),
  };
}

beforeEach(() => {
  mockFocused = true;
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

test('a new photo slides in every 2 seconds, then it starts over', async () => {
  const photos = await open();
  expect(photos.showing()).toBe('Photo 1 of 3');

  photos.wait(1999);
  expect(photos.scrollTo).not.toHaveBeenCalled();
  photos.wait(1);
  expect(photos.scrollTo).toHaveBeenLastCalledWith({ x: width, animated: true });
  photos.scrolledTo(width);
  expect(photos.showing()).toBe('Photo 2 of 3');

  photos.wait(2000);
  photos.scrolledTo(2 * width);
  expect(photos.showing()).toBe('Photo 3 of 3');

  // On to the copy of photo 1, and from there unseen to the real one.
  photos.wait(2000);
  expect(photos.scrollTo).toHaveBeenLastCalledWith({ x: 3 * width, animated: true });
  photos.scrolledTo(3 * width);
  expect(photos.scrollTo).toHaveBeenLastCalledWith({ x: 0, animated: false });
  expect(photos.showing()).toBe('Photo 1 of 3');
  photos.close();
});

test('it waits while a finger is on the photos', async () => {
  const photos = await open();
  photos.drag(true);
  photos.wait(5000);
  expect(photos.scrollTo).not.toHaveBeenCalled();
  photos.drag(false);
  photos.wait(2000);
  expect(photos.scrollTo).toHaveBeenCalledTimes(1);
  photos.close();
});

test('it stops while another screen is on top', async () => {
  mockFocused = false;
  const photos = await open();
  photos.wait(5000);
  expect(photos.scrollTo).not.toHaveBeenCalled();
  photos.close();
});
