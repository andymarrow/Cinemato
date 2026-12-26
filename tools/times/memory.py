"""Answers a reader gave earlier, asked for again: what the tests read instead of the cinemas' pictures."""


class Memory:
    def __init__(self, saved): self.size = tuple(saved['size']); self.seen = saved['seen']
    def page(self): return self.seen['page']
    def white(self): return self.seen['white']
    def bands(self, x0, x1, y0, y1): return self.seen[f'bands{x0},{x1},{y0},{y1}']
    def after(self, box): return self.seen[f'after{list(box)}']
    def fit(self, box, gap=1.0): return self.seen[f'fit{list(box)}{gap}']
    def lines(self, boxes, kind): return [self.seen[f'{kind}{list(b)}'] for b in boxes]
