package com.example.kutiflix.provider;

import java.util.List;

/**
 * Web tarafındaki src/providers/MediaProvider.js sözleşmesinin Java karşılığı.
 * Yeni kaynak bağlamak için bu arayüzü uygula.
 */
public interface MediaProvider {
    final class Item {
        public final String id, title, type; // type: film | dizi | anime
        public Item(String id, String title, String type) { this.id = id; this.title = title; this.type = type; }
    }

    final class Episode {
        public final String id, title;
        public final int season, episode;
        public Episode(String id, int season, int episode, String title) { this.id = id; this.season = season; this.episode = episode; this.title = title; }
    }

    final class Stream {
        public final String src, type; // type: mp4 | webm | hls
        public final List<String> subtitleSrcs;
        public Stream(String src, String type, List<String> subtitleSrcs) { this.src = src; this.type = type; this.subtitleSrcs = subtitleSrcs; }
    }

    List<Item> getHome() throws Exception;
    List<Item> search(String query) throws Exception;
    List<Episode> getEpisodes(String id) throws Exception;
    /** Altyazılar dönse bile oynatıcı altyazıyı varsayılan olarak kapalı başlatmalıdır. */
    Stream resolveStream(String id) throws Exception;
}
