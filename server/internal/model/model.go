package model

type Platform string

const (
	X       Platform = "x"
	TikTok  Platform = "tiktok"
	Reddit  Platform = "reddit"
	YouTube Platform = "youtube"
)

var Platforms = []Platform{X, TikTok, Reddit, YouTube}

func ValidPlatform(p Platform) bool {
	for _, x := range Platforms {
		if x == p {
			return true
		}
	}
	return false
}

type Kind string

const (
	KindLaunch     Kind = "launch"
	KindWork       Kind = "work"
	KindDiscussion Kind = "discussion"
	KindIndustry   Kind = "industry"
	KindOther      Kind = "other"
)

var Kinds = []Kind{KindLaunch, KindWork, KindDiscussion, KindIndustry, KindOther}

func ValidKind(k Kind) bool {
	for _, x := range Kinds {
		if x == k {
			return true
		}
	}
	return false
}

type Momentum string

const (
	MomentumNew     Momentum = "new"
	MomentumRising  Momentum = "rising"
	MomentumSteady  Momentum = "steady"
	MomentumCooling Momentum = "cooling"
)

type Query struct {
	Platform Platform `json:"platform"`
	Query    string   `json:"query"`
}

type Radar struct {
	ID          string   `json:"id"`
	Name        string   `json:"name"`
	Focus       string   `json:"focus"`
	Color       string   `json:"color"`
	Icon        string   `json:"icon"`
	Queries     []Query  `json:"queries"`
	Exclude     []string `json:"exclude"`
	Enabled     bool     `json:"enabled"`
	IntervalMin int      `json:"intervalMin"`
	CreatedAt   int64    `json:"createdAt"`
}

type Post struct {
	ID         string   `json:"id"`
	Platform   Platform `json:"platform"`
	URL        string   `json:"url"`
	Author     string   `json:"author"`
	AuthorName string   `json:"authorName"`
	Followers  int64    `json:"followers"`
	Community  string   `json:"community"`
	Text       string   `json:"text"`
	PostedAt   int64    `json:"postedAt"`
	Likes      int64    `json:"likes"`
	Comments   int64    `json:"comments"`
	Shares     int64    `json:"shares"`
	Views      int64    `json:"views"`
	FirstSeen  int64    `json:"firstSeen"`
	LastSeen   int64    `json:"lastSeen"`
}

type Topic struct {
	ID        string             `json:"id"`
	RadarID   string             `json:"radarId"`
	Title     string             `json:"title"`
	Summary   string             `json:"summary"`
	Angle     string             `json:"angle"`
	Kind      Kind               `json:"kind"`
	Heat      float64            `json:"heat"`
	PeakHeat  float64            `json:"peakHeat"`
	PeakAt    int64              `json:"peakAt"`
	Posts     int64              `json:"posts"`
	Authors   int64              `json:"authors"`
	Platforms map[Platform]int64 `json:"platforms"`
	ZhPosts   int64              `json:"zhPosts"`
	FirstSeen int64              `json:"firstSeen"`
	LastSeen  int64              `json:"lastSeen"`
	UpdatedAt int64              `json:"updatedAt"`
}

type Snap struct {
	TopicID string  `json:"-"`
	At      int64   `json:"at"`
	Heat    float64 `json:"heat"`
	Posts   int64   `json:"posts"`
}

type Scan struct {
	ID         int64              `json:"id"`
	RadarID    string             `json:"radarId"`
	StartedAt  int64              `json:"startedAt"`
	FinishedAt int64              `json:"finishedAt"`
	Calls      int64              `json:"calls"`
	Failed     int64              `json:"failed"`
	Posts      int64              `json:"posts"`
	Kept       int64              `json:"kept"`
	Topics     int64              `json:"topics"`
	CostMicro  int64              `json:"costMicro"`
	Platforms  map[Platform]int64 `json:"platforms"`
	Error      string             `json:"error"`
	LLMTokens  int64              `json:"llmTokens"`
	LLMCost    int64              `json:"llmCostMicro"`
	Ledger     []Call             `json:"-"`
}

type Call struct {
	ID        int64    `json:"id"`
	ScanID    int64    `json:"scanId"`
	RadarID   string   `json:"radarId"`
	At        int64    `json:"at"`
	Platform  Platform `json:"platform"`
	Provider  string   `json:"provider"`
	Endpoint  string   `json:"endpoint"`
	Free      bool     `json:"free"`
	Fallback  bool     `json:"fallback"`
	OK        bool     `json:"ok"`
	Posts     int64    `json:"posts"`
	CostMicro int64    `json:"costMicro"`
	Ms        int64    `json:"ms"`
}
