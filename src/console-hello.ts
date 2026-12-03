import { EMAIL, SITE_URL } from './site';

const FACE = String.raw`
    ,~~~~~,
   ( o   o )
    \  ‿  /
   /|‾‾‾‾‾|\
`;

export function sayHello() {
  const title = 'font: 700 16px system-ui; color: #E8A317';
  const body = 'font: 13px system-ui; color: inherit';
  console.log(`%c${FACE}`, 'font: 12px monospace; color: #2F6F73');
  console.log('%cYou opened devtools. We should talk.', title);
  console.log(
    '%cThe 3D tour is three.js plus Blender scenes built from Python, with no UI framework.\n' +
      'Source: https://github.com/mvanderbeek27/personal-website\n' +
      `Hiring? ${EMAIL}\n` +
      `There are six more easter eggs in the 3D tour (${SITE_URL}/tour/). The key is pinned to the pegboard.`,
    body,
  );
}
