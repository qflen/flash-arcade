export type Quality = 'low' | 'medium' | 'high';

const store = 'volt-and-moss:view';

let shared: ReturnType<typeof create> | undefined;

export function view() {
  return shared ??= create();
}

function create() {
  let quality: Quality = 'high';
  try {
    const saved = localStorage.getItem(store);
    if (saved === 'low' || saved === 'medium' || saved === 'high') quality = saved;
  } catch {}
  const order: Quality[] = ['low', 'medium', 'high'];
  return {
    get quality() {
      return quality;
    },
    next() {
      quality = order[(order.indexOf(quality) + 1) % order.length];
      try {
        localStorage.setItem(store, quality);
      } catch {}
      return quality;
    },
  };
}
