# -*- coding: utf-8 -*-
"""Kodi için sağlayıcı sözleşmesi (web tarafındaki MediaProvider ile aynı mantık)."""


class Provider:
    def get_home(self):
        """[{'id', 'title', 'type'}] döndürür."""
        raise NotImplementedError

    def search(self, query):
        raise NotImplementedError

    def get_detail(self, item_id):
        """{'id', 'title', 'type', 'seasons': [{'season', 'episodes': [{'id', 'episode', 'title'}]}]}"""
        raise NotImplementedError

    def resolve_stream(self, play_id):
        """{'src', 'type', 'subtitles': [{'label', 'lang', 'src'}]} — altyazı varsayılan kapalı açılır."""
        raise NotImplementedError


class MockProvider(Provider):
    """Yerel örnek sağlayıcı: dış bağlantı yok."""

    CATALOG = [
        {'id': 'film-1', 'title': 'Örnek Film 1', 'type': 'film'},
        {'id': 'dizi-1', 'title': 'Örnek Dizi 1', 'type': 'dizi'},
        {'id': 'anime-1', 'title': 'Örnek Anime 1', 'type': 'anime'},
    ]

    def get_home(self):
        return list(self.CATALOG)

    def search(self, query):
        q = (query or '').lower()
        return [i for i in self.CATALOG if q in i['title'].lower()]

    def get_detail(self, item_id):
        item = next((i for i in self.CATALOG if i['id'] == item_id), None)
        if not item:
            return None
        if item['type'] == 'film':
            seasons = [{'season': 1, 'episodes': [{'id': item_id, 'episode': None, 'title': item['title']}]}]
        else:
            seasons = [{'season': s, 'episodes': [{'id': '%s-s%de%d' % (item_id, s, e), 'episode': e, 'title': 'Bölüm %d' % e}
                                                   for e in range(1, 5)]} for s in (1, 2)]
        return dict(item, seasons=seasons)

    def resolve_stream(self, play_id):
        return {'src': '', 'type': 'mp4', 'subtitles': []}


def create_provider():
    # Yeni kaynak: burada kendi Provider sınıfını döndür.
    return MockProvider()
