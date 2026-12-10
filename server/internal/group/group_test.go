package group

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/wquguru/buzzradar/server/internal/model"
)

type fakeLLM struct {
	system, user, answer string
}

func (f *fakeLLM) Complete(_ context.Context, system, user string) (string, error) {
	f.system, f.user = system, user
	return f.answer, nil
}

func TestParseKeepsValidGroups(t *testing.T) {
	ans := "```json\n" + `{"topics":[
	 {"ref":"T1","title":"Nano Banana 3 图像模型发布","summary":"大家在比较图层分解和多轮编辑的一致性。","angle":"实测图层分解给设计师看","kind":"launch","posts":[1,2,2,9]},
	 {"ref":"T1","title":"重复引用同一个旧话题","summary":"第二次引用 T1 应当被当成新话题。","kind":"weird","posts":[3]},
	 {"ref":"new","title":"短","summary":"标题太短会被丢掉，哪怕摘要够长。","kind":"work","posts":[4]},
	 {"ref":"new","title":"帖子全部越界的话题","summary":"帖子编号都超出范围，所以不成话题。","kind":"work","posts":[0,99]}
	]}` + "\n```"
	groups, err := Parse(ans, 5, map[string]string{"T1": "topic-1"})
	if err != nil {
		t.Fatal(err)
	}
	if len(groups) != 2 {
		t.Fatalf("got %d groups: %+v", len(groups), groups)
	}
	first := groups[0]
	if first.Ref != "topic-1" || first.Kind != model.KindLaunch || first.Angle == "" || len(first.Posts) != 2 || first.Posts[1] != 1 {
		t.Fatalf("first = %+v", first)
	}
	second := groups[1]
	if second.Ref != "" || second.Kind != model.KindOther || second.Posts[0] != 2 {
		t.Fatalf("second = %+v", second)
	}
}

func TestParseRejects(t *testing.T) {
	for _, ans := range []string{"no json here", `{"topics":[{"title":"x"`, `{"topics":[{"title":"太短","summary":"短","posts":[1]}]}`} {
		if _, err := Parse(ans, 3, nil); !errors.Is(err, ErrRejected) {
			t.Errorf("%q: want ErrRejected, got %v", ans, err)
		}
	}
	groups, err := Parse(`{"topics":[]}`, 3, nil)
	if err != nil || len(groups) != 0 {
		t.Fatalf("empty topics is a valid answer: %v %v", groups, err)
	}
}

func TestPostsBuildsPrompt(t *testing.T) {
	now := time.Date(2026, 12, 9, 12, 0, 0, 0, time.UTC).UnixMilli()
	posts := []model.Post{
		{ID: "x:1", Platform: model.X, Author: "alice", Likes: 12000, Shares: 300, Views: 2_500_000, PostedAt: now - 3*3600*1000, Text: "Nano Banana 3 is out"},
		{ID: "reddit:2", Platform: model.Reddit, Author: "bob", Community: "aivideo", Likes: 900, Comments: 40, PostedAt: now - 1000, Text: "Layer split demo"},
	}
	current := []model.Topic{{ID: "t-old", Title: "Nano Banana 3"}}
	f := &fakeLLM{answer: `{"topics":[{"ref":"T1","title":"Nano Banana 3 图像模型","summary":"官方发布后大家在试图层分解。","angle":"做一期图层分解实测","kind":"launch","posts":[1,2]}]}`}
	groups, err := Posts(context.Background(), f, "AI 创作工具", posts, current, map[string]string{"x:1": "t-old"}, now)
	if err != nil {
		t.Fatal(err)
	}
	if len(groups) != 1 || groups[0].Ref != "t-old" {
		t.Fatalf("groups = %+v", groups)
	}
	for _, want := range []string{"T1：Nano Banana 3", "［已归入 T1］", "12k", "2.5M", "r/aivideo", "3 小时前", "刚刚"} {
		if !strings.Contains(f.user, want) {
			t.Errorf("prompt is missing %q:\n%s", want, f.user)
		}
	}
	if !strings.Contains(f.system, "AI 创作工具") {
		t.Error("system prompt should carry the radar focus")
	}
}

func TestHelpers(t *testing.T) {
	if Compact(999) != "999" || Compact(12_345) != "12k" || Compact(3_400_000) != "3.4M" {
		t.Fatal("compact")
	}
	if AgeText(30*time.Minute) != "刚刚" || AgeText(5*time.Hour) != "5 小时前" || AgeText(72*time.Hour) != "3 天前" {
		t.Fatal("age text")
	}
	if Truncate("你好世界", 2) != "你好…" || Truncate("abc", 5) != "abc" {
		t.Fatal("truncate")
	}
}
