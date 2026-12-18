# -*- coding: utf-8 -*-
"""Kutiflix Kodi eklentisi — şablon. Listeleme sağlar; oynatma seçili sağlayıcının resolve_stream sonucuna bağlıdır."""
import sys
from urllib.parse import parse_qsl, urlencode

import xbmcgui
import xbmcplugin

sys.path.insert(0, sys.path[0] + '/resources/lib')
from provider import create_provider  # noqa: E402

HANDLE = int(sys.argv[1])
BASE = sys.argv[0]
PROVIDER = create_provider()


def url(**kw):
    return BASE + '?' + urlencode(kw)


def list_items(items):
    for it in items:
        li = xbmcgui.ListItem(label=it['title'])
        xbmcplugin.addDirectoryItem(HANDLE, url(action='detail', id=it['id']), li, isFolder=True)
    xbmcplugin.endOfDirectory(HANDLE)


def list_detail(item_id):
    d = PROVIDER.get_detail(item_id)
    if not d:
        return xbmcplugin.endOfDirectory(HANDLE, succeeded=False)
    for s in d['seasons']:
        for ep in s['episodes']:
            label = ep['title'] if ep['episode'] is None else '%d. Sezon · %d. %s' % (s['season'], ep['episode'], ep['title'])
            li = xbmcgui.ListItem(label=label)
            li.setProperty('IsPlayable', 'true')
            xbmcplugin.addDirectoryItem(HANDLE, url(action='play', id=ep['id']), li, isFolder=False)
    xbmcplugin.endOfDirectory(HANDLE)


def play(play_id):
    stream = PROVIDER.resolve_stream(play_id)
    if not stream or not stream.get('src'):
        xbmcgui.Dialog().notification('Kutiflix', 'Kaynak bağlı değil (şablon).')
        return xbmcplugin.setResolvedUrl(HANDLE, False, xbmcgui.ListItem())
    li = xbmcgui.ListItem(path=stream['src'])
    # Altyazılar eklenir ama varsayılan olarak gösterilmez.
    xbmcplugin.setResolvedUrl(HANDLE, True, li)


def router():
    params = dict(parse_qsl(sys.argv[2][1:]))
    action = params.get('action')
    if action == 'detail':
        list_detail(params['id'])
    elif action == 'play':
        play(params['id'])
    else:
        list_items(PROVIDER.get_home())


if __name__ == '__main__':
    router()
