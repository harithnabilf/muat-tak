import { describe, expect, it } from 'vitest';
import { SHOP, SHOP_ALWAYS, shopFor, shopLinks, shoppingList } from './childShop';

describe('what to buy for young children', () => {
  it('suggests a strap for tall storage, a TV strap for a TV', () => {
    expect(shopFor({ topic: 'tip', tone: 'warn', text: 'Wardrobe: 200 cm tall.' })[0].id).toBe('antiTip');
    expect(shopFor({ topic: 'tip', tone: 'warn', text: 'TV cabinet: strap the cabinet… and the TV to the wall' })[0].id).toBe('tvStrap');
  });

  it('suggests nothing for what is already fine, but a mat for the play space', () => {
    expect(shopFor({ topic: 'corners', tone: 'good', text: 'Rounded' })).toEqual([]);
    expect(shopFor({ topic: 'play', tone: 'good', text: '' }).map((x) => x.id)).toEqual(['playMat']);
  });

  it('lists each thing once, then socket covers, cord cleats and door guards', () => {
    const list = shoppingList([
      { topic: 'tip', tone: 'bad', text: 'Wardrobe' },
      { topic: 'tip', tone: 'warn', text: 'Bookcase' },
      { topic: 'climb', tone: 'bad', text: 'Window 1' },
    ]);
    const ids = list.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.slice(0, 3)).toEqual(['antiTip', 'cabinetLock', 'windowLock']);
    expect(ids.slice(-3)).toEqual(SHOP_ALWAYS.map((x) => x.id));
  });

  it('links to Malaysian shop searches, and IKEA only where IKEA sells its own', () => {
    const links = shopLinks(SHOP.cornerGuard);
    expect(links.map((l) => l.shop)).toEqual(['Lazada', 'Shopee', 'IKEA']);
    expect(links[0].url).toBe('https://www.lazada.com.my/catalog/?q=baby%20corner%20guard');
    expect(links[1].url.startsWith('https://shopee.com.my/search?keyword=')).toBe(true);
    expect(shopLinks(SHOP.windowLock).map((l) => l.shop)).toEqual(['Lazada', 'Shopee']);
  });
});
