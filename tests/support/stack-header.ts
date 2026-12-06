import { screen } from 'expo-router/testing-library';

type JsonNode = { type: string; props: Record<string, unknown>; children: (JsonNode | string)[] | null };

function collect(type: string, match: (props: Record<string, unknown>) => boolean): Record<string, unknown>[] {
  const found: Record<string, unknown>[] = [];
  const visit = (node: JsonNode | JsonNode[] | string | null) => {
    if (!node || typeof node === 'string') return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (node.type === type && match(node.props)) found.push(node.props);
    node.children?.forEach(visit);
  };
  visit(screen.toJSON() as JsonNode | JsonNode[] | null);
  return found;
}

/** Props of every native stack bar on screen that is shown (`headerShown: true`). */
export const shownHeaders = () => collect('RNSScreenStackHeaderConfig', (props) => props.hidden === false);

/** Titles of the native stack bars that are shown, outermost screens last. */
export const shownTitles = () => shownHeaders().map((props) => props.title);

/** Props of the native screens of every stack on screen. */
export const nativeScreens = () => collect('RNSScreen', () => true);

/** `edges` of every safe-area view on screen. */
export const safeAreaEdges = () => collect('RNCSafeAreaView', () => true).map((props) => props.edges);

/**
 * Titles of the stack screens whose bar is hidden. On iOS the native back is labelled with the title of the
 * previous screen even when that screen's bar is hidden.
 */
export const hiddenHeaderTitles = () => collect('RNSScreenStackHeaderConfig', (props) => props.hidden === true).map((props) => props.title);
