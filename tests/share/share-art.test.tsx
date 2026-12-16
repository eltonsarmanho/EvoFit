import { render, screen } from '@testing-library/react-native';

import { ShareArt } from '@/features/share/components/art/share-art';
import { FORMATS, MODELS, type ShareData, type ShareFormat, type ShareModel } from '@/features/share/domain/share-data';

import { free, watched, workout } from './fixtures';

const art = (data: ShareData, model: ShareModel, format: ShareFormat, showWatch = true) => (
  <ShareArt data={data} model={model} format={format} width={360} showName showWatch={showWatch} phrase="Treino pago." />
);

const variants = MODELS.flatMap((model) => FORMATS.map((format) => [model.id, format.id] as const));

describe.each(variants)('%s in %s', (model, format) => {
  it('SHARE-04, SHARE-14: draws the official logo at the size of the format', async () => {
    await render(art(workout, model, format));

    const picture = screen.getByTestId(`share-art-${model}-${format}`);
    expect(picture.props.style).toMatchObject({ width: 360, height: format === 'story' ? 640 : 360 });
    expect(screen.getByTestId(/^art-logo-/)).toBeTruthy();
    expect(screen.getByText('Marina')).toBeTruthy();
    expect(screen.queryByText(/Souza/)).toBeNull();
  });

  it('SHARE-15, SHARE-21: shows minutes, kcal and zone, without the watch name or a heart rate', async () => {
    await render(art(watched, model, format));

    for (const text of ['52', 'minutos', '386', 'kcal', 'Zona 3', 'moderada']) expect(screen.getByText(text)).toBeTruthy();
    expect(screen.queryByText(/rel[óo]gio|garmin|polar|bpm/i)).toBeNull();
    expect(screen.getByRole('image').props.accessibilityLabel).not.toMatch(/rel[óo]gio|garmin|polar|bpm/i);
  });

  it('SHARE-23, SHARE-24: has no watch block without the data or with it turned off', async () => {
    const view = await render(art(workout, model, format));
    expect(screen.queryByText('kcal')).toBeNull();

    await view.rerender(art(watched, model, format, false));
    expect(screen.queryByText('kcal')).toBeNull();
    expect(screen.queryByText('Zona 3')).toBeNull();
  });

  it('SHARE-20: draws a free workout without an exercise count', async () => {
    await render(art(free, model, format));

    expect(screen.getByText('Treino Livre')).toBeTruthy();
    expect(screen.queryByText(/exerc[íi]cio/)).toBeNull();
  });
});
