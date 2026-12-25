package app.moreum.note;

import android.content.Context;
import android.content.SharedPreferences;
import java.time.LocalDate;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** 화면(웹)이 미리 알려 준 날짜별 질문. 답은 여기에 두지 않는다. */
final class Question {
    final String text;
    final String[] choices;
    final boolean done;

    private Question(String text, String[] choices, boolean done) {
        this.text = text;
        this.choices = choices;
        this.done = done;
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("moreum", Context.MODE_PRIVATE);
    }

    static Question today(Context c) {
        String day = LocalDate.now().toString();
        try {
            JSONObject o = new JSONObject(prefs(c).getString("sync", ""));
            JSONArray q = o.getJSONObject("next").optJSONArray(day);
            String[] list = new String[q == null ? 0 : Math.min(3, q.length() - 1)];
            for (int i = 0; i < list.length; i++) list[i] = q.getString(i + 1);
            return new Question(q == null ? "" : q.getString(0), list, day.equals(o.optString("done")));
        } catch (JSONException e) {
            return new Question("", new String[0], false);
        }
    }
}
