import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker';
import { Asset } from 'expo-media-library';
import { shareAsync } from 'expo-sharing';
import { Alert, Linking, StyleSheet, type ImageStyle, type ViewStyle } from 'react-native';
import { captureRef, releaseCapture } from 'react-native-view-shot';

import { ShareComposer } from '@/features/share/components/share-composer';
import { gestureStep, stampSpots } from '@/features/share/domain/photo';
import { phraseFor } from '@/features/share/domain/share-data';
import { exportWidth } from '@/features/share/export';

import { watched, workout } from './fixtures';

const { deletedFiles } = jest.requireMock('expo-file-system') as { deletedFiles: jest.Mock };
const hidden = { includeHiddenElements: true };
const scale = globalThis as { testFontScale?: number };

const press = (name: string, role: 'button' | 'link' | 'tab' | 'switch' = 'button') =>
  act(async () => fireEvent.press(screen.getByRole(role, { name })));
const gives = (uri: string) =>
  jest.mocked(launchImageLibraryAsync).mockResolvedValueOnce({ canceled: false, assets: [{ uri, width: 1000, height: 2000 }] } as never);

/** The preview first, the exported copy second or the other way round: both must be the same. */
const pictures = (testID: string) => screen.getAllByTestId(testID, hidden);
const both = <T,>(testID: string) => pictures(testID).map((node) => StyleSheet.flatten(node.props.style) as T);
const preview = () => screen.getByRole('image', { name: /Sua foto/ });
/** Position in canvas units, whatever the width of each copy. The width stays in points, to compare zooms. */
const photoAt = () => {
  const arts = screen.getAllByTestId(/^photo-art-/, hidden).map((node) => (StyleSheet.flatten(node.props.style) as ViewStyle).width as number);
  return both<ImageStyle>('art-photo').map((style, index) => {
    const unit = arts[index] / 360;
    return { left: Math.round((style.left as number) / unit), top: Math.round((style.top as number) / unit), width: style.width as number };
  });
};

async function withPhoto(data = workout, uri = 'file:///cache/a.jpg') {
  const view = await compose(<ShareComposer data={data} />);
  await press('Usar minha foto');
  gives(uri);
  await press('Escolher da galeria');
  return view;
}

/** Renders with the choices open: they are behind "Personalizar" (UXS-35). */
async function compose(element: Parameters<typeof render>[0]) {
  const view = await render(element);
  await press('Personalizar');
  return view;
}

beforeEach(() => jest.clearAllMocks());

it('SHARE-28, UXS-35: opens on the EvoFit art, with the photo one tap away and the choices closed', async () => {
  await render(<ShareComposer data={workout} />);

  expect(screen.getByRole('image', { name: /Arte do treino/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Usar minha foto' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Compartilhar' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Salvar imagem' })).toBeTruthy();
  expect(screen.queryByRole('tab')).toBeNull();
  expect(screen.queryByRole('switch')).toBeNull();
  expect(screen.queryByText('Coloque sua foto no treino')).toBeNull();

  await press('Personalizar');
  expect(screen.getByRole('tab', { name: 'Performance' })).toBeTruthy();
  await press('Fechar opções');
  expect(screen.queryByRole('tab')).toBeNull();
});

it('UXS-35: with a photo, changing it stays in sight and the way back is offered', async () => {
  await render(<ShareComposer data={workout} />);
  await press('Usar minha foto');
  gives('file:///cache/a.jpg');
  await press('Escolher da galeria');

  expect(screen.getByRole('link', { name: 'Trocar foto' })).toBeTruthy();
  expect(screen.queryByRole('tab')).toBeNull();
  await press('Voltar à arte EvoFit');
  expect(screen.getByRole('image', { name: /Arte do treino/ })).toBeTruthy();
});

it('SHARE-29: without a photo, offers the two ways and nothing to send', async () => {
  await compose(<ShareComposer data={workout} />);
  await press('Usar minha foto');

  expect(screen.getByText('Coloque sua foto no treino')).toBeTruthy();
  expect(screen.getByText(/A foto fica só no seu aparelho/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Tirar foto' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Escolher da galeria' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Compartilhar' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Salvar imagem' })).toBeNull();
  expect(screen.queryByTestId(/art-/, hidden)).toBeNull();
});

it('SHARE-30: shows the photo in the Rodapé, and each of the four styles in both formats', async () => {
  await withPhoto();

  expect(pictures('photo-art-footer-story')).toHaveLength(2);
  for (const [label, id] of [['Carimbo', 'stamp'], ['Capa', 'cover'], ['Moldura', 'frame'], ['Rodapé', 'footer']]) {
    await press(label, 'tab');
    expect(pictures(`photo-art-${id}-story`)).toHaveLength(2);
  }
  await press('Feed 1:1', 'tab');
  expect(pictures('photo-art-footer-feed')).toHaveLength(2);
});

it('SHARE-36: shares and saves the photo art at full size', async () => {
  await withPhoto();

  await press('Compartilhar');
  await press('Salvar imagem', 'link');

  expect(captureRef).toHaveBeenCalledTimes(2);
  const [ref] = jest.mocked(captureRef).mock.calls[0] as unknown as [{ current: { props: { testID: string; style: ViewStyle } } }];
  expect(ref.current.props.testID).toBe('photo-art-footer-story');
  expect((StyleSheet.flatten(ref.current.props.style) as ViewStyle).width).toBe(exportWidth());
  expect(shareAsync).toHaveBeenCalledTimes(1);
  expect(Asset.create).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Imagem salva.')).toBeTruthy();
});

it('does not leave the message of one picture under another', async () => {
  await withPhoto();
  await press('Salvar imagem', 'link');

  await press('Voltar à arte EvoFit');

  expect(screen.queryByText('Imagem salva.')).toBeNull();
});

it.each([
  ['another style', () => press('Capa', 'tab')],
  ['another format', () => press('Feed 1:1', 'tab')],
  ['another zoom', () => press('Aproximar', 'link')],
  ['the name hidden', () => press('Mostrar meu nome', 'switch')],
  [
    'another photo',
    async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation((_, __, buttons) => void buttons![1].onPress?.());
      gives('file:///cache/b.jpg');
      await press('Trocar foto', 'link');
      alert.mockRestore();
    },
  ],
])('does not say the picture was saved over %s', async (_, change) => {
  await withPhoto();
  await press('Salvar imagem', 'link');
  expect(screen.getByText('Imagem salva.')).toBeTruthy();

  await change();

  expect(screen.queryByText('Imagem salva.')).toBeNull();
});

/** An export that ends only when the test says so. */
function pending() {
  let done: (uri: string) => void = () => undefined;
  let fail: () => void = () => undefined;
  jest.mocked(captureRef).mockImplementationOnce(
    () =>
      new Promise((resolve, reject) => {
        done = resolve as never;
        fail = () => reject(new Error('x'));
      }),
  );
  return { done: () => act(async () => done('file:///cache/art.png')), fail: () => act(async () => fail()) };
}

// The choices are held, so only new data, as from "Buscar dados do relógio", changes a picture being made.
it('SHARE-07: says a failure even if the picture changed while it was being made', async () => {
  const view = await withPhoto();
  const capture = pending();
  await press('Compartilhar');

  await view.rerender(<ShareComposer data={watched} />);
  await capture.fail();

  expect(screen.getByText('Não foi possível gerar a imagem.')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Tentar de novo' })).toBeTruthy();
});

it('does not say the picture was saved if the data changed while it was being made', async () => {
  const view = await withPhoto();
  const capture = pending();
  await press('Salvar imagem', 'link');

  await view.rerender(<ShareComposer data={watched} />);
  await capture.done();

  expect(screen.queryByText('Imagem salva.')).toBeNull();
});

/** Each choice on the screen and whether it can be touched. */
const choices = () =>
  screen.container
    .queryAll((node) => ['tab', 'switch', 'link'].includes(node.props.accessibilityRole))
    // The native switch inside a row says it with its own prop.
    .map((node) => Boolean(node.props.accessibilityState?.disabled ?? node.props.disabled));

it('holds every choice of the EvoFit art while the picture is being made', async () => {
  await compose(<ShareComposer data={watched} />);
  const capture = pending();
  await press('Compartilhar');

  expect(choices().length).toBeGreaterThan(8);
  expect(choices()).not.toContain(false);

  await capture.done();
  expect(choices()).not.toContain(true);
});

it.each(['Rodapé', 'Carimbo', 'Capa', 'Moldura'])('holds every choice of the photo art, %s, while the picture is being made', async (style) => {
  await withPhoto(watched);
  await press(style, 'tab');
  await press('Aproximar', 'link');
  const capture = pending();
  await press('Compartilhar');

  expect(choices()).not.toContain(false);

  await capture.done();
  // All back, the zoom ones too, as the photo is between the two ends.
  expect(choices()).not.toContain(true);
});

it('moves nothing by finger or screen reader while the picture is being made', async () => {
  await withPhoto();
  const before = photoAt();
  const capture = pending();
  await press('Compartilhar');

  const stage = screen.getByTestId('photo-stage').props;
  expect([stage.onStartShouldSetResponder(), stage.onMoveShouldSetResponder()]).toEqual([false, false]);
  await act(async () => fireEvent(preview(), 'accessibilityAction', { nativeEvent: { actionName: 'down' } }));
  expect(photoAt()).toEqual(before);

  await capture.done();
  expect(screen.getByTestId('photo-stage').props.onStartShouldSetResponder()).toBe(true);
});

it('SHARE-39: opens no sheet and keeps no picture when the screen is left while it is being made', async () => {
  const view = await withPhoto();
  const capture = pending();
  await press('Compartilhar');

  await act(async () => view.unmount());
  await capture.done();

  expect(shareAsync).not.toHaveBeenCalled();
  expect(releaseCapture).toHaveBeenCalledWith('file:///cache/art.png');
});

it.each([
  ['another model', () => press('Performance', 'tab')],
  ['another format', () => press('Feed 1:1', 'tab')],
  ['another phrase', () => press('Trocar frase', 'link')],
  ['the watch hidden', () => press('Mostrar dados do relógio', 'switch')],
])('does not say the EvoFit art was saved over %s', async (_, change) => {
  await compose(<ShareComposer data={watched} />);
  await press('Salvar imagem', 'link');
  expect(screen.getByText('Imagem salva.')).toBeTruthy();

  await change();

  expect(screen.queryByText('Imagem salva.')).toBeNull();
});

it('does not say the picture was saved once the watch data arrives', async () => {
  const view = await compose(<ShareComposer data={workout} />);
  await press('Salvar imagem', 'link');

  await view.rerender(<ShareComposer data={watched} />);

  expect(screen.queryByText('Imagem salva.')).toBeNull();
});

it('does not say the picture was saved over another stamp', async () => {
  await withPhoto();
  await press('Carimbo', 'tab');
  await press('Salvar imagem', 'link');

  await press('Trocar carimbo', 'link');

  expect(screen.queryByText('Imagem salva.')).toBeNull();
});

it('keeps the four styles in two rows with a larger font', async () => {
  scale.testFontScale = 1.2;
  await withPhoto();

  const rows = screen.container
    .queryAll((node) => node.props.accessibilityRole === 'tablist')
    .map((list) => (StyleSheet.flatten(list.props.style) as ViewStyle).flexWrap);
  expect(rows.filter((wrap) => wrap === 'wrap')).toHaveLength(1);
  scale.testFontScale = undefined;
});

it('SHARE-39: removes the exported picture once the gallery has its copy', async () => {
  await withPhoto();

  await press('Salvar imagem', 'link');

  expect(jest.mocked(releaseCapture).mock.calls).toEqual([['file:///cache/art.png']]);
});

it.each([
  ['the photo is removed', () => press('Remover foto', 'link')],
  ['the screen is left', () => act(async () => screen.unmount())],
])('SHARE-39: keeps a shared picture for the other app, and removes it when %s', async (_, leave) => {
  await withPhoto();
  await press('Compartilhar');
  expect(releaseCapture).not.toHaveBeenCalled();

  await leave();

  expect(releaseCapture).toHaveBeenCalledWith('file:///cache/art.png');
});

it('holds the photo while the picture is being made', async () => {
  let finish: (uri: string) => void = () => undefined;
  jest.mocked(captureRef).mockImplementationOnce(() => new Promise((resolve) => (finish = resolve as never)));
  await withPhoto();
  await press('Salvar imagem', 'link');

  const off = (name: string) => screen.getByRole('link', { name }).props.accessibilityState.disabled;
  expect([off('Trocar foto'), off('Remover foto')]).toEqual([true, true]);

  await act(async () => finish('file:///cache/art.png'));
  expect([off('Trocar foto'), off('Remover foto')]).toEqual([false, false]);
});

it('SHARE-38: says so when the picked file cannot be drawn', async () => {
  await withPhoto();

  // The preview takes no touches, so the event is fired as the image would.
  await act(async () => pictures('art-photo').at(-1)!.props.onError());

  expect(screen.getByText('Coloque sua foto no treino')).toBeTruthy();
  expect(screen.getByText('Não foi possível abrir a foto. Tente de novo.')).toBeTruthy();
  expect(deletedFiles.mock.calls).toEqual([['file:///cache/a.jpg']]);
});

it('SHARE-29: without a photo, offers nothing to send with a large font either', async () => {
  scale.testFontScale = 2;
  await compose(<ShareComposer data={workout} />);
  await press('Usar minha foto');

  expect(screen.queryByRole('button', { name: 'Compartilhar' })).toBeNull();
  scale.testFontScale = undefined;
});

it('SHARE-30: starts a new photo framed from the middle', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation((_, __, buttons) => void buttons![1].onPress?.());
  await withPhoto();
  const first = photoAt()[0];
  await press('Aproximar', 'link');

  gives('file:///cache/b.jpg');
  await press('Trocar foto', 'link');

  expect(photoAt()[0]).toEqual(first);
  alert.mockRestore();
});

it('SHARE-33: each format keeps its own place for the stamp', async () => {
  await withPhoto();
  await press('Carimbo', 'tab');
  const corner = () => {
    const [style] = both<ViewStyle>('art-stamp');
    const size = style.width as number;
    const side = size === 0 ? 1 : size;
    return { x: (style.left as number) / side, y: (style.top as number) / side };
  };
  const story = corner();
  await press('Mudar de lugar', 'link');
  const moved = corner();
  expect(moved).not.toEqual(story);

  await press('Feed 1:1', 'tab');
  const [feed] = stampSpots('feed');
  expect(corner()).toEqual({ x: (feed.x - 70) / 140, y: (feed.y - 70) / 140 });

  await press('Stories 9:16', 'tab');
  expect(corner()).toEqual(moved);
});

describe('gestures', () => {
  const stage = () => screen.getByTestId('photo-stage');
  const fire = (name: string, nativeEvent: object) => act(async () => fireEvent(stage(), name, { nativeEvent }));
  const finger = (pageX: number, pageY: number) => ({ pageX, pageY });
  const unit = () => (StyleSheet.flatten(preview().props.style) as ViewStyle).width as number / 360;
  const drag = async (from: { x: number; y: number }, dx: number, dy: number) => {
    const u = unit();
    await fire('responderGrant', { locationX: from.x * u, locationY: from.y * u });
    await fire('responderMove', { touches: [finger(100, 100)] });
    await fire('responderMove', { touches: [finger(100 + dx * u, 100 + dy * u)] });
    await fire('responderRelease', { touches: [] });
  };

  it('SHARE-31: moves the photo with one finger, on the preview and on the export', async () => {
    await withPhoto();
    expect(photoAt().map((at) => at.top)).toEqual([-40, -40]);

    await drag({ x: 180, y: 100 }, 0, 30);

    expect(photoAt().map((at) => at.top)).toEqual([-10, -10]);
  });

  it('holds the finger against the scroll of the screen, and lets go if the system takes it', async () => {
    await withPhoto();
    const scrolls = () => screen.container.queryAll((node) => node.props.scrollEnabled !== undefined)[0].props.scrollEnabled;
    let held: unknown;

    await act(async () => {
      held = stage().props.onResponderGrant({ nativeEvent: { locationX: 10, locationY: 10 } });
    });
    // True on Android keeps the screen under the art from scrolling.
    expect(held).toBe(true);
    expect([stage().props.onStartShouldSetResponder(), stage().props.onMoveShouldSetResponder()]).toEqual([true, true]);
    expect(stage().props.onResponderTerminationRequest()).toBe(false);
    expect(scrolls()).toBe(false);

    await fire('responderTerminate', { touches: [] });
    expect(scrolls()).toBe(true);
  });

  it('SHARE-33: the stamp follows every step of the finger, however fast they come', async () => {
    await withPhoto();
    await press('Carimbo', 'tab');
    const left = () => Math.round((both<ViewStyle>('art-stamp')[0].left as number) / ((both<ViewStyle>('art-stamp')[0].width as number) / 164));
    const [start] = stampSpots('story');
    const u = unit();
    await fire('responderGrant', { locationX: start.x * u, locationY: start.y * u });
    await fire('responderMove', { touches: [finger(100, 100)] });
    const move = stage().props.onResponderMove;

    // Two events before the screen is drawn again.
    await act(async () => {
      move({ nativeEvent: { touches: [finger(100 - 20 * u, 100)] } });
      move({ nativeEvent: { touches: [finger(100 - 40 * u, 100)] } });
    });

    expect(left()).toBe(start.x - 82 - 40);
  });

  it('SHARE-31: zooms with two fingers', async () => {
    await withPhoto();
    const widths = () => photoAt().map((at) => at.width);
    const before = widths();

    await fire('responderGrant', { locationX: 10, locationY: 10 });
    await fire('responderMove', { touches: [finger(0, 0), finger(100, 0)] });
    await fire('responderMove', { touches: [finger(-50, 0), finger(150, 0)] });

    expect(widths()[0]).toBeCloseTo(before[0] * 2);
    expect(widths()[1]).toBeCloseTo(before[1] * 2);
  });

  it('keeps the screen still while a finger is on the art', async () => {
    await withPhoto();
    const scrolls = () => screen.container.queryAll((node) => node.props.scrollEnabled !== undefined)[0].props.scrollEnabled;
    expect(scrolls()).toBe(true);

    await fire('responderGrant', { locationX: 10, locationY: 10 });
    expect(scrolls()).toBe(false);

    await fire('responderRelease', { touches: [] });
    expect(scrolls()).toBe(true);
  });

  it('SHARE-33: drags the stamp when the finger starts on it, and the photo elsewhere', async () => {
    await withPhoto();
    await press('Carimbo', 'tab');
    const stampLeft = () => both<ViewStyle>('art-stamp').map((s) => Math.round((s.left as number) / ((s.width as number) / 164)));
    const [start] = stampSpots('story');
    expect(stampLeft()).toEqual([start.x - 82, start.x - 82]);

    await drag(start, -40, -20);
    expect(stampLeft()).toEqual([start.x - 122, start.x - 122]);
    expect(photoAt()[0].top).toBe(-40);

    await drag({ x: 40, y: 80 }, 0, 30);
    expect(photoAt()[0].top).toBe(-10);
    expect(stampLeft()).toEqual([start.x - 122, start.x - 122]);
  });

  it('a finger that arrives or leaves moves nothing', () => {
    const one = [finger(0, 0)];
    const two = [finger(0, 0), finger(10, 0)];

    expect(gestureStep([], one)).toEqual({ dx: 0, dy: 0, scale: 1 });
    expect(gestureStep(one, two)).toEqual({ dx: 0, dy: 0, scale: 1 });
    expect(gestureStep(two, [])).toEqual({ dx: 0, dy: 0, scale: 1 });
    expect(gestureStep(one, [finger(3, -4)])).toEqual({ dx: 3, dy: -4, scale: 1 });
    expect(gestureStep(two, [finger(0, 2), finger(30, 2)])).toEqual({ dx: 10, dy: 2, scale: 3 });
  });
});

it('SHARE-32: zooms with the buttons, off at each end', async () => {
  await withPhoto();
  const off = (name: string) => screen.getByRole('link', { name }).props.accessibilityState.disabled;
  const before = photoAt()[0].width;
  expect(off('Afastar')).toBe(true);

  await press('Aproximar', 'link');
  expect(photoAt()[0].width).toBeCloseTo(before * 1.25);
  expect(off('Afastar')).toBe(false);

  for (let i = 0; i < 8; i++) await press('Aproximar', 'link');
  expect(photoAt()[0].width).toBeCloseTo(before * 3);
  expect(off('Aproximar')).toBe(true);
});

it('SHARE-32: moves and zooms from the screen reader', async () => {
  await withPhoto();
  expect(preview().props.accessibilityActions.map((action: { label: string }) => action.label)).toEqual([
    'Mover a foto para a esquerda',
    'Mover a foto para a direita',
    'Mover a foto para cima',
    'Mover a foto para baixo',
    'Aproximar',
    'Afastar',
  ]);
  const act_ = (actionName: string) => act(async () => fireEvent(preview(), 'accessibilityAction', { nativeEvent: { actionName } }));
  const before = photoAt()[0];

  await act_('down');
  expect(photoAt()[0].top).toBe(before.top + 24);
  await act_('up');
  expect(photoAt()[0].top).toBe(before.top);
  await act_('closer');
  expect(photoAt()[0].width).toBeCloseTo(before.width * 1.25);
  const zoomed = photoAt()[0].left;
  await act_('right');
  expect(photoAt()[0].left).toBe(zoomed + 24);
  await act_('left');
  expect(photoAt()[0].left).toBe(zoomed);
  await act_('farther');
  expect(photoAt()[0].width).toBeCloseTo(before.width);
});

it('SHARE-33: changes the words, the ink and the corner of the stamp', async () => {
  await withPhoto();
  await press('Carimbo', 'tab');
  const words = () => screen.queryAllByText('PAGO', hidden).length;
  const corner = () => {
    const [style] = both<ViewStyle>('art-stamp');
    const size = style.width as number;
    return `${Math.round(((style.left as number) / size) * 164 + 82)},${Math.round(((style.top as number) / size) * 164 + 82)}`;
  };
  expect(words()).toBe(2);

  await press('Trocar carimbo', 'link');
  expect(screen.getAllByText('TÁ', hidden)).toHaveLength(2);
  await press('Cor: Branco', 'link');
  expect(screen.getByRole('link', { name: 'Cor: Azul' })).toBeTruthy();

  const seen = [corner()];
  for (let i = 0; i < 4; i++) {
    await press('Mudar de lugar', 'link');
    seen.push(corner());
  }
  const spots = stampSpots('story').map((spot) => `${spot.x},${spot.y}`);
  expect(seen).toEqual([...spots, spots[0]]);
});

it('SHARE-34: changes the phrase on the Capa and the Moldura, and the colour of the Moldura', async () => {
  await withPhoto();
  expect(screen.queryByRole('link', { name: 'Trocar frase' })).toBeNull();

  await press('Capa', 'tab');
  await press('Trocar frase', 'link');
  expect(screen.getAllByText(phraseFor(workout.date, 1), hidden)).toHaveLength(2);

  await press('Moldura', 'tab');
  expect(screen.getAllByText(phraseFor(workout.date, 1), hidden)).toHaveLength(2);
  await press('Moldura: Azul', 'link');
  await press('Moldura: Escura', 'link');
  expect(screen.getByRole('link', { name: 'Moldura: Clara' })).toBeTruthy();
  expect(screen.getAllByTestId('art-logo-light', hidden)).toHaveLength(2);
});

it('takes the name and the watch off the photo art', async () => {
  await withPhoto(watched);
  expect(screen.getAllByText('kcal', hidden)).toHaveLength(2);

  await press('Mostrar meu nome', 'switch');
  await press('Mostrar dados do relógio', 'switch');

  expect(screen.queryByText('kcal', hidden)).toBeNull();
  expect(screen.queryByText(/Marina/, hidden)).toBeNull();
});

it('SHARE-37: explains a denied camera and keeps the gallery', async () => {
  const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined as never);
  jest.mocked(requestCameraPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
  await compose(<ShareComposer data={workout} />);
  await press('Usar minha foto');

  await press('Tirar foto');

  expect(screen.getByText(/libere a câmera nos ajustes/)).toBeTruthy();
  expect(launchCameraAsync).not.toHaveBeenCalled();
  await press('Abrir ajustes', 'link');
  expect(settings).toHaveBeenCalled();

  gives('file:///cache/a.jpg');
  await press('Escolher da galeria');
  expect(pictures('photo-art-footer-story')).toHaveLength(2);
  expect(screen.queryByText(/libere a câmera/)).toBeNull();
});

it('SHARE-38: giving up changes nothing, and a photo that does not open is said', async () => {
  await compose(<ShareComposer data={workout} />);
  await press('Usar minha foto');

  await press('Escolher da galeria');
  expect(screen.getByText('Coloque sua foto no treino')).toBeTruthy();
  expect(screen.queryByText('Não foi possível abrir a foto. Tente de novo.')).toBeNull();

  jest.mocked(launchImageLibraryAsync).mockRejectedValueOnce(new Error('x'));
  await press('Escolher da galeria');
  expect(screen.getByText('Não foi possível abrir a foto. Tente de novo.')).toBeTruthy();
});

it('SHARE-39, SHARE-40: changes and removes the photo, removing each cached copy', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await withPhoto();
  const choose = async (text: string) => {
    await press('Trocar foto', 'link');
    const buttons = alert.mock.calls.at(-1)![2]!;
    expect(buttons.map((button) => button.text)).toEqual(['Tirar foto', 'Escolher da galeria', 'Cancelar']);
    await act(async () => buttons.find((button) => button.text === text)!.onPress?.());
  };

  // Giving up keeps the photo and its copy.
  await choose('Escolher da galeria');
  expect(deletedFiles).not.toHaveBeenCalled();
  expect(pictures('art-photo')[0].props.source).toEqual({ uri: 'file:///cache/a.jpg' });

  gives('file:///cache/b.jpg');
  await choose('Escolher da galeria');
  expect(deletedFiles.mock.calls).toEqual([['file:///cache/a.jpg']]);
  expect(pictures('art-photo')[0].props.source).toEqual({ uri: 'file:///cache/b.jpg' });

  await press('Remover foto', 'link');
  expect(deletedFiles.mock.calls.at(-1)).toEqual(['file:///cache/b.jpg']);
  expect(screen.getByText('Coloque sua foto no treino')).toBeTruthy();
});

it('SHARE-39: removes the cached copy when the screen is left', async () => {
  const view = await withPhoto();
  expect(deletedFiles).not.toHaveBeenCalled();

  await act(async () => view.unmount());

  expect(deletedFiles.mock.calls).toEqual([['file:///cache/a.jpg']]);
});

it('SHARE-39: removes a photo that arrives after the screen was left', async () => {
  let answer: (result: unknown) => void = () => undefined;
  jest.mocked(launchImageLibraryAsync).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve as never)));
  const view = await compose(<ShareComposer data={workout} />);
  await press('Usar minha foto');
  await press('Escolher da galeria');

  await act(async () => view.unmount());
  await act(async () => answer({ canceled: false, assets: [{ uri: 'file:///cache/late.jpg', width: 10, height: 10 }] }));

  expect(deletedFiles.mock.calls).toEqual([['file:///cache/late.jpg']]);
});
