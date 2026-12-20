import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { closeSetupTab } from '../closeSetupTab';

const getCurrent = vi.fn();
const query = vi.fn();
const create = vi.fn(async () => {});
const remove = vi.fn(async () => {});

describe('closeSetupTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(fakeBrowser.tabs, { getCurrent, query, create, remove });
    getCurrent.mockResolvedValue({ id: 7, windowId: 3 });
  });

  it('closes the tab', async () => {
    query.mockResolvedValue([{ id: 7 }, { id: 8 }]);

    await closeSetupTab();

    expect(query).toHaveBeenCalledWith({ windowId: 3 });
    expect(remove).toHaveBeenCalledWith(7);
    expect(create).not.toHaveBeenCalled();
  });

  it('opens an empty tab first when it is the only one, so the window stays', async () => {
    query.mockResolvedValue([{ id: 7 }]);

    await closeSetupTab();

    expect(create).toHaveBeenCalledWith({ windowId: 3 });
    expect(create.mock.invocationCallOrder[0]!).toBeLessThan(remove.mock.invocationCallOrder[0]!);
  });
});
