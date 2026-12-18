package com.example.kutiflix;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.example.kutiflix.provider.MediaProvider;
import com.example.kutiflix.provider.MockProvider;

/** İskelet: seçili sağlayıcının ana sayfa listesini gösterir. */
public class MainActivity extends Activity {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        MediaProvider provider = new MockProvider(); // yeni kaynak: burada kendi sağlayıcını seç
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setBackgroundColor(Color.parseColor("#0b0b0d"));
        list.setPadding(32, 32, 32, 32);
        try {
            for (MediaProvider.Item it : provider.getHome()) {
                TextView tv = new TextView(this);
                tv.setText(it.title + "  ·  " + it.type);
                tv.setTextColor(Color.WHITE);
                tv.setTextSize(18);
                tv.setPadding(0, 20, 0, 20);
                list.addView(tv);
            }
        } catch (Exception e) {
            TextView err = new TextView(this);
            err.setText("Liste alınamadı: " + e.getMessage());
            err.setTextColor(Color.WHITE);
            list.addView(err);
        }
        ScrollView scroll = new ScrollView(this);
        scroll.addView(list);
        setContentView(scroll);
    }
}
