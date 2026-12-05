import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ItemsListService, ListParams } from './items-list.service';

interface MockItem {
  id: string;
}

@Injectable()
class TestItemsListService extends ItemsListService<ListParams, MockItem> {
  fetchSpy = vi.fn((params: ListParams) =>
    of({
      rows: [{ id: `item-page-${params.page}` }],
      countTotal: 25,
    })
  );

  override getItems(params: ListParams) {
    return this.fetchSpy(params);
  }
}

describe('ItemsListService', () => {
  let service: TestItemsListService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [TestItemsListService],
    });
    service = TestBed.inject(TestItemsListService);
  });

  it('should fetch page 1 with offset 0 and compute pagination signals', async () => {
    await vi.waitFor(() => {
      TestBed.tick();
      expect(service.items()).toEqual([{ id: 'item-page-1' }]);
    });

    expect(service.fetchSpy).toHaveBeenCalledWith(expect.objectContaining({ page: 1, offset: 0, limit: 10 }));
    expect(service.countTotal()).toBe(25);
    expect(service.totalPages()).toBe(3);
    expect(service.hasMore()).toBe(true);
  });

  it('should compute offset from page when loadPage is called', async () => {
    await vi.waitFor(() => {
      TestBed.tick();
      expect(service.items()).toEqual([{ id: 'item-page-1' }]);
    });

    service.loadPage(3);
    await vi.waitFor(() => {
      TestBed.tick();
      expect(service.fetchSpy).toHaveBeenCalledTimes(2);
    });

    expect(service.fetchSpy).toHaveBeenLastCalledWith(expect.objectContaining({ page: 3, offset: 20, limit: 10 }));
    expect(service.hasMore()).toBe(false);
  });

  it('should reset page to 1 when setParam or doOrder is called', async () => {
    await vi.waitFor(() => {
      TestBed.tick();
      expect(service.items()).toEqual([{ id: 'item-page-1' }]);
    });

    service.loadPage(2);
    await vi.waitFor(() => {
      TestBed.tick();
      expect(service.page()).toBe(2);
    });

    service.setParam('search', 'climate');
    expect(service.page()).toBe(1);
    expect(service.params().search).toBe('climate');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(service.fetchSpy).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, search: 'climate' }));
    });

    service.loadPage(2);
    service.doOrder('createdAt', 'desc');
    expect(service.page()).toBe(1);
    expect(service.params().orderBy).toBe('createdAt');
    expect(service.params().order).toBe('DESC');
  });

  it('should restore default params on reset and refetch on reload', async () => {
    await vi.waitFor(() => {
      TestBed.tick();
      expect(service.items()).toEqual([{ id: 'item-page-1' }]);
    });

    service.setParam('search', 'vote');
    service.loadPage(2);
    service.reset();

    expect(service.page()).toBe(1);
    expect(service.params().search).toBeNull();

    const callsBeforeReload = service.fetchSpy.mock.calls.length;
    service.reload();
    await vi.waitFor(() => {
      TestBed.tick();
      expect(service.fetchSpy.mock.calls.length).toBeGreaterThan(callsBeforeReload);
    });
  });
});
