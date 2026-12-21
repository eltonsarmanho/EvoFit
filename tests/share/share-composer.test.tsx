import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { shareAsync } from 'expo-sharing';
import { Linking } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { ShareComposer } from '@/features/share/components/share-composer';
import { PHRASES, phraseFor } from '@/features/share/domain/share-data';
import { exportWidth } from '@/features/share/export';

import { watched, workout } from './fixtures';

const press = (name: string, role: 'button' | 'link' | 'tab' | 'switch' = 'button') =>
  act(async () => fireEvent.press(screen.getByRole(role, { name })));
/** The preview; the hidden copy of the export is out of the accessibility tree. */
const preview = () => screen.getByRole('image', { name: /Arte do treino/ }).props;
/** The preview and the exported copy, in this order or the other: both must say the same. */
const pictures = (testID: string) => screen.getAllByTestId(testID, { includeHiddenElements: true });

/** Renders with the choices open: they are behind "Personalizar" (UXS-35). */
async function compose(element: Parameters<typeof render>[0]) {
  const view = await render(element);
  await press('Personalizar');
  return view;
}

beforeEach(() => jest.clearAllMocks());

it('SHARE-03, SHARE-08: opens on a preview of Conquista in Stories, with nothing sent', async () => {
  await compose(<ShareComposer data={workout} />);

  expect(preview().testID).toBe('share-art-achievement-story');
  expect(shareAsync).not.toHaveBeenCalled();
  expect(captureRef).not.toHaveBeenCalled();
});

it('SHARE-04: the preview and the exported copy follow the model and the format', async () => {
  await compose(<ShareComposer data={workout} />);

  await press('Performance', 'tab');
  await press('Feed 1:1', 'tab');
  expect(pictures('share-art-performance-feed')).toHaveLength(2);
  await press('Minimalista', 'tab');
  expect(pictures('share-art-minimal-feed')).toHaveLength(2);
});

it('changes the phrase of Conquista on both', async () => {
  await compose(<ShareComposer data={workout} />);
  expect(screen.getAllByText(phraseFor(workout.date), { includeHiddenElements: true })).toHaveLength(2);

  await press('Trocar frase', 'link');

  expect(screen.getAllByText(phraseFor(workout.date, 1), { includeHiddenElements: true })).toHaveLength(2);
  expect(PHRASES).toContain(phraseFor(workout.date, 1));
});

it('SHARE-11, SHARE-23: takes the name and the watch off the preview and the exported copy', async () => {
  await compose(<ShareComposer data={watched} />);
  expect(screen.getAllByText('Marina', { includeHiddenElements: true })).toHaveLength(2);
  expect(screen.getAllByText('kcal', { includeHiddenElements: true })).toHaveLength(2);

  await press('Mostrar meu nome', 'switch');
  await press('Mostrar dados do relógio', 'switch');

  expect(screen.queryByText('Marina', { includeHiddenElements: true })).toBeNull();
  expect(screen.queryByText('kcal', { includeHiddenElements: true })).toBeNull();
  expect(preview().accessibilityLabel).not.toContain('Marina');
});

it('offers no watch switch without watch data', async () => {
  await compose(<ShareComposer data={workout} />);

  expect(screen.queryByRole('switch', { name: 'Mostrar dados do relógio' })).toBeNull();
});

it('SHARE-06, SHARE-07: blocks a second tap while working, then offers to try again', async () => {
  let fail: () => void = () => undefined;
  (captureRef as jest.Mock).mockImplementationOnce(() => new Promise((_, reject) => (fail = () => reject(new Error('x')))));
  await compose(<ShareComposer data={workout} />);

  await press('Compartilhar');
  await press('Gerando imagem…');
  expect(captureRef).toHaveBeenCalledTimes(1);

  await act(async () => fail());
  expect(screen.getByText('Não foi possível gerar a imagem.')).toBeTruthy();

  await press('Tentar de novo', 'link');
  expect(shareAsync).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Não foi possível gerar a imagem.')).toBeNull();
});

it('SHARE-16: says the image was saved', async () => {
  await compose(<ShareComposer data={workout} />);

  await press('Salvar imagem', 'link');

  expect(Asset.create).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Imagem salva.')).toBeTruthy();
});

it('SHARE-17: explains a denied gallery, opens the settings and keeps the sharing', async () => {
  (requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({ granted: false });
  const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  await compose(<ShareComposer data={workout} />);

  await press('Salvar imagem', 'link');
  expect(screen.getByText(/libere o acesso às fotos/)).toBeTruthy();
  await press('Abrir ajustes', 'link');
  expect(settings).toHaveBeenCalled();

  await press('Compartilhar');
  expect(shareAsync).toHaveBeenCalledTimes(1);
});

it('SHARE-05: exports the full size copy, never the preview', async () => {
  await compose(<ShareComposer data={workout} />);
  await press('Feed 1:1', 'tab');

  await press('Compartilhar');

  const [target] = (captureRef as jest.Mock).mock.calls[0];
  expect(target.current.props.style).toMatchObject({ width: exportWidth(), height: exportWidth() });
});

it('SHARE-06: blocks a second tap while saving', async () => {
  let finish: (value: unknown) => void = () => undefined;
  (captureRef as jest.Mock).mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
  await compose(<ShareComposer data={workout} />);

  await press('Salvar imagem', 'link');
  await press('Salvando…', 'link');
  await press('Compartilhar');
  expect(captureRef).toHaveBeenCalledTimes(1);

  await act(async () => finish('file:///cache/art.png'));
  expect(Asset.create).toHaveBeenCalledTimes(1);
});

it('SHARE-11: starts from the stored choice about the name and tells each change', async () => {
  const change = jest.fn();
  await compose(<ShareComposer data={workout} initialShowName={false} onShowNameChange={change} />);
  expect(screen.queryByText('Marina', { includeHiddenElements: true })).toBeNull();

  await press('Mostrar meu nome', 'switch');

  expect(change).toHaveBeenCalledWith(true);
  expect(screen.getAllByText('Marina', { includeHiddenElements: true })).toHaveLength(2);
});
