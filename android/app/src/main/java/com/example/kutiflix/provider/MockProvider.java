package com.example.kutiflix.provider;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Yerel örnek sağlayıcı: dış bağlantı yok. */
public class MockProvider implements MediaProvider {
    private final List<Item> catalog = new ArrayList<>();

    public MockProvider() {
        catalog.add(new Item("film-1", "Örnek Film 1", "film"));
        catalog.add(new Item("film-2", "Örnek Film 2", "film"));
        catalog.add(new Item("dizi-1", "Örnek Dizi 1", "dizi"));
        catalog.add(new Item("anime-1", "Örnek Anime 1", "anime"));
    }

    @Override public List<Item> getHome() { return new ArrayList<>(catalog); }

    @Override public List<Item> search(String query) {
        List<Item> out = new ArrayList<>();
        String q = query == null ? "" : query.toLowerCase(Locale.forLanguageTag("tr"));
        for (Item it : catalog) if (it.title.toLowerCase(Locale.forLanguageTag("tr")).contains(q)) out.add(it);
        return out;
    }

    @Override public List<Episode> getEpisodes(String id) {
        List<Episode> out = new ArrayList<>();
        if (id.startsWith("film")) { out.add(new Episode(id, 1, 0, "Film")); return out; }
        for (int s = 1; s <= 2; s++) for (int e = 1; e <= 4; e++) out.add(new Episode(id + "-s" + s + "e" + e, s, e, "Bölüm " + e));
        return out;
    }

    @Override public Stream resolveStream(String id) {
        // Örnek video uygulamaya assets olarak eklenebilir; şablonda boş bırakıldı.
        return new Stream("", "mp4", new ArrayList<>());
    }
}
