package com.hazemalsaleh.salati;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Local plugin: hands the next 30 days of prayer times to the home-screen widget.
        registerPlugin(WidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
