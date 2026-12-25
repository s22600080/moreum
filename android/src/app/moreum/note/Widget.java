package app.moreum.note;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDate;

/** 홈 화면에서 바로 누르는 오늘의 질문. 무엇을 골랐는지는 홈 화면에 보이지 않는다. */
public class Widget extends AppWidgetProvider {
    private static final int[] A = {R.id.a1, R.id.a2, R.id.a3};

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        m.updateAppWidget(ids, draw(c));
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (m == null) return; // 위젯이 없는 기기
        ComponentName me = new ComponentName(c, Widget.class);
        if (m.getAppWidgetIds(me).length > 0) m.updateAppWidget(me, draw(c));
    }

    private static RemoteViews draw(Context c) {
        Question s = Question.today(c);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        boolean ask = !s.done && !s.text.isEmpty();
        v.setTextViewText(R.id.q, ask ? s.text : s.done ? "오늘은 남겼어요. 쉬어도 돼요." : "눌러서 질문 하나 보기");
        v.setViewVisibility(R.id.choices, ask ? View.VISIBLE : View.GONE);
        for (int i = 0; i < A.length; i++) {
            boolean on = ask && i < s.choices.length;
            v.setViewVisibility(A[i], on ? View.VISIBLE : View.GONE);
            if (!on) continue;
            v.setTextViewText(A[i], s.choices[i]);
            v.setOnClickPendingIntent(A[i], open(c, answer(i), 10 + i));
        }
        v.setOnClickPendingIntent(R.id.a4, open(c, answer(9), 19));
        v.setOnClickPendingIntent(android.R.id.background, open(c, "/", 1));
        return v;
    }

    private static String answer(int i) {
        return "/?day=" + LocalDate.now() + "&a=" + i;
    }

    static PendingIntent open(Context c, String path, int code) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(Site.ORIGIN + path), c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
