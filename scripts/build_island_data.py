# -*- coding: utf-8 -*-
"""
將 generate_review_exams.py 與課程精華轉換為《3D 學習島群島征服複習網站》前端題庫 js/island_data.js
"""
import json
import os
import re
import subprocess
import sys

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "js", "island_data.js"))

sys.path.insert(0, ROOT_DIR)
import generate_review_exams as gre  # noqa: E402

# 常見形近字干擾字庫（供抓錯別字點擊改錯時的選字盤使用）
CHAR_DISTRACTORS = {
    "到": ["道", "倒", "悼"],
    "自": ["字", "白", "目"],
    "屑": ["肖", "消", "銷"],
    "尤": ["友", "龍", "右"],
    "座": ["坐", "做", "作"],
    "假": ["暇", "遐", "霞"],
    "虎": ["盧", "慮", "虛"],
    "威": ["成", "感", "盛"],
    "惶": ["皇", "慌", "煌"],
    "散": ["撒", "撤", "澈"],
    "城": ["誠", "成", "盛"],
    "琴": ["瑟", "琵", "琶"],
    "退": ["腿", "追", "褪"],
    "兵": ["賓", "濱", "乒"],
    "計": ["記", "紀", "技"],
    "誕": ["挺", "延", "庭"],
    "禮": ["理", "裡", "體"],
    "暖": ["緩", "援", "媛"],
    "鈴": ["零", "領", "鄰"],
    "雪": ["雷", "霜", "雲"],
    "茶": ["菜", "荼", "草"],
    "波": ["坡", "破", "披"],
    "禮": ["理", "裡", "體"],
    "盤": ["般", "搬", "磐"],
    "餅": ["併", "屏", "瓶"],
    "橘": ["桔", "菊", "局"],
    "甜": ["舔", "恬", "甜"],
    "酸": ["俊", "峻", "駿"],
    "摘": ["滴", "適", "敵"],
    "籃": ["藍", "欄", "攔"],
}

# 各課專屬：句子重組、修辭／概念分類、課文脈絡排序
CUSTOM_STAGE_ACTIVITIES = {
    "01_第07課_大小剛好的鞋子": {
        "sentence_orders": [
            {
                "id": "L07_SO_1",
                "prompt": "請將〈大小剛好的鞋子〉的核心體悟依序重組為通順的句子：",
                "chunks": ["我們以為的常識，", "並不一定是", "放之四海而皆準的", "唯一標準。"],
                "explain": "課文透過緬甸拖鞋與埃及公車的例子，提醒我們切勿用單一文化視角批判他人。",
                "tag": "L07-句子重組"
            },
            {
                "id": "L07_SO_2",
                "prompt": "請重組作者對待不同文化應有的態度：",
                "chunks": ["面對不熟悉的", "文化與習俗，", "我們應該多一分", "理解與尊重。"],
                "explain": "放下偏見、先了解背後原因，才能真正尊重多元文化。",
                "tag": "L07-句子重組"
            }
        ],
        "rhetoric_classify": {
            "id": "L07_RC_1",
            "prompt": "請將下列課文重點歸類為「文化現象（事實）」或「作者的反思（觀點）」：",
            "categories": ["文化現象（事實）", "作者反思（觀點）"],
            "items": [
                {"text": "緬甸人穿小一號拖鞋，讓腳跟直接著地。", "category": "文化現象（事實）"},
                {"text": "在埃及公車上，沒人坐的空位反而乏人問津。", "category": "文化現象（事實）"},
                {"text": "恣意批判他人行徑，正顯現出自己的無知。", "category": "作者反思（觀點）"},
                {"text": "沒有哪一種規矩是放之四海而皆準的。", "category": "作者反思（觀點）"}
            ],
            "explain": "客觀描述當地人的做法屬於「事實」；作者提出的價值判斷與省思屬於「觀點」。",
            "tag": "L07-事實與觀點"
        },
        "story_order": {
            "id": "L07_ST_1",
            "prompt": "請依照課文〈大小剛好的鞋子〉的敘事脈絡，排出正確的思考轉折順序：",
            "steps": [
                "初到緬甸仰光，看見路人穿小一號拖鞋，誤以為他們缺乏常識。",
                "得知雨季積水深，小一號拖鞋能避免雨水濺溼紗籠下襬。",
                "聯想到埃及公車沒人敢坐空位的例子，反省自己曾有的偏見。",
                "體悟到「大小剛好的鞋子」其實是各國文化因地制宜的智慧。"
            ],
            "explain": "作者從「誤解批判」→「了解原因」→「舉例印證」→「反思包容」。",
            "tag": "L07-課文脈絡排序"
        }
    },
    "02_第08課_狐假虎威": {
        "sentence_orders": [
            {
                "id": "L08_SO_1",
                "prompt": "請將〈狐假虎威〉的關鍵文言句重組並對應其含義：",
                "chunks": ["虎不知", "百獸之畏己而走也，", "以為", "畏狐也。"],
                "explain": "老虎不知道百獸是因為害怕自己才逃跑，還以為牠們怕的是狐狸。",
                "tag": "L08-文言句重組"
            },
            {
                "id": "L08_SO_2",
                "prompt": "請重組狐狸欺騙老虎的話語：",
                "chunks": ["天帝使我", "長百獸，", "今子食我，", "是逆天帝命也。"],
                "explain": "「長」讀作ㄓㄤˇ（統領）；「逆」指違背。",
                "tag": "L08-文言句重組"
            }
        ],
        "rhetoric_classify": {
            "id": "L08_RC_1",
            "prompt": "請辨析下列文言文中的「之」字用法，拖曳／點選歸類：",
            "categories": ["代詞（牠／牠們）", "結構助詞（的）"],
            "items": [
                {"text": "「百獸見『之』皆走」（《戰國策》）", "category": "代詞（牠／牠們）"},
                {"text": "「天帝使我為百獸『之』王」", "category": "結構助詞（的）"},
                {"text": "「虎求百獸而食『之』」", "category": "代詞（牠／牠們）"},
                {"text": "「狐假虎『之』威」", "category": "結構助詞（的）"}
            ],
            "explain": "動詞後的「之」多為代詞（牠／牠們）；名詞之間的「之」多為「的」。",
            "tag": "L08-之字辨析"
        },
        "story_order": {
            "id": "L08_ST_1",
            "prompt": "請依照〈狐假虎威〉的情節發展排出正確順序：",
            "steps": [
                "老虎在森林裡捕獲一隻狐狸，正準備吃掉牠。",
                "狐狸謊稱自己是天帝派來的百獸之長，邀老虎跟在身後驗證。",
                "森林裡的野獸看見老虎跟在後面，嚇得紛紛拔腿就跑。",
                "老虎誤以為百獸真的害怕狐狸，便放走了狡猾的狐狸。"
            ],
            "explain": "起（虎捕狐）→ 承（狐設局）→ 轉（百獸逃）→ 合（虎受騙）。",
            "tag": "L08-寓言情節排序"
        }
    },
    "03_第09課_空城計": {
        "sentence_orders": [
            {
                "id": "L09_SO_1",
                "prompt": "請重組諸葛亮面對司馬懿大軍壓境時的沉著表現：",
                "chunks": ["諸葛亮大開城門，", "自己在城樓上", "焚香彈琴，", "神態十分從容。"],
                "explain": "諸葛亮故意展現毫無防備的平靜姿態，讓多疑的司馬懿產生戒心。",
                "tag": "L09-句子重組"
            },
            {
                "id": "L09_SO_2",
                "prompt": "請重組司馬懿決定撤軍的心理推論：",
                "chunks": ["亮平生謹慎，", "不曾弄險，", "今大開城門，", "必有埋伏！"],
                "explain": "司馬懿因太了解諸葛亮一貫謹慎的作風，反而中了反心理戰。",
                "tag": "L09-文言推論"
            }
        ],
        "rhetoric_classify": {
            "id": "L09_RC_1",
            "prompt": "請將〈空城計〉中的人物表現與性格特質配對歸類：",
            "categories": ["諸葛亮（沉著智謀）", "司馬懿（謹慎多疑）"],
            "items": [
                {"text": "軍力懸殊仍面不改色，焚香撫琴", "category": "諸葛亮（沉著智謀）"},
                {"text": "看見空城反而懷疑城內設有重重埋伏", "category": "司馬懿（謹慎多疑）"},
                {"text": "精準算準對手性格，大膽行險退敵", "category": "諸葛亮（沉著智謀）"},
                {"text": "不顧兒子司馬昭勸阻，下令全軍後撤", "category": "司馬懿（謹慎多疑）"}
            ],
            "explain": "空城計之所以成功，關鍵在於諸葛亮掌握了司馬懿多疑的性格弱點。",
            "tag": "L09-人物性格分析"
        },
        "story_order": {
            "id": "L09_ST_1",
            "prompt": "請排出〈空城計〉故事發展的先後順序：",
            "steps": [
                "街亭失守，司馬懿率領十五萬大軍直逼兵力空虛的西城。",
                "諸葛亮臨危不亂，下令隱藏軍旗、大開城門並讓老兵灑掃街道。",
                "司馬懿兵臨城下，見諸葛亮在城樓上撫琴微笑，懷疑有伏兵。",
                "司馬懿下令退兵，諸葛亮撫掌大笑，並向眾官解釋計策原委。"
            ],
            "explain": "依序為：危機逼近 → 設下空城 → 敵軍生疑撤退 → 事後解說。",
            "tag": "L09-課文脈絡排序"
        }
    },
    "04_第10課_耶誕節": {
        "sentence_orders": [
            {
                "id": "L10_SO_1",
                "prompt": "請重組描寫耶誕夜溫暖氛圍的句子：",
                "chunks": ["窗外雖然", "飄著冰冷的白雪，", "屋子裡卻洋溢著", "團聚與祝福的溫暖。"],
                "explain": "運用「映襯」修辭，以外在的寒冷襯托屋內的溫馨。",
                "tag": "L10-句子重組"
            },
            {
                "id": "L10_SO_2",
                "prompt": "請重組耶誕節傳遞愛與分享的核心精神：",
                "chunks": ["真正的耶誕禮物，", "不在於價格昂貴，", "而在於那份", "真誠關懷的心意。"],
                "explain": "物質之外的善意與陪伴，才是最珍貴的節日祝福。",
                "tag": "L10-句子重組"
            }
        ],
        "rhetoric_classify": {
            "id": "L10_RC_1",
            "prompt": "請判斷下列句子主要運用了哪一種修辭技巧：",
            "categories": ["映襯（對比）", "擬人（轉化）"],
            "items": [
                {"text": "寒風在窗外呼嘯，壁爐裡的火光卻溫暖了每個人的心。", "category": "映襯（對比）"},
                {"text": "銀白色的雪花在夜空中跳著輕盈的圓舞曲。", "category": "擬人（轉化）"},
                {"text": "雖然禮物包裝樸素，裡面裝載的卻是無價的祝福。", "category": "映襯（對比）"},
                {"text": "街角的路燈眨著柔和的眼睛，守護晚歸的行人。", "category": "擬人（轉化）"}
            ],
            "explain": "「映襯」將相反或相對的事物並舉對比；「擬人」賦予事物人的動作或情感。",
            "tag": "L10-修辭判斷"
        },
        "story_order": {
            "id": "L10_ST_1",
            "prompt": "請排出描寫節慶氛圍由外而內的寫作層次順序：",
            "steps": [
                "遠景描寫街頭白雪紛飛、燈飾閃耀的冬夜景象。",
                "鏡頭拉近至溫暖的屋內，家人齊聚裝飾耶誕樹。",
                "交換充滿心意的祝福與禮物，彼此分享感恩的話語。",
                "點出節日背後關於愛、寬容與關懷的深層意義。"
            ],
            "explain": "由外景入內景、由具體活動昇華至內心感悟，是記敘兼抒情的常見結構。",
            "tag": "L10-寫作層次排序"
        }
    },
    "05_第11課_下午茶風波": {
        "sentence_orders": [
            {
                "id": "L11_SO_1",
                "prompt": "請重組面對人際誤會時的正確處理方式：",
                "chunks": ["當誤會發生時，", "與其互相指責，", "不如冷靜溝通，", "釐清事情的真相。"],
                "explain": "《下午茶風波》透過一場看似小事的衝突，引導讀者學會換位思考與理性溝通。",
                "tag": "L11-句子重組"
            },
            {
                "id": "L11_SO_2",
                "prompt": "請重組描寫衝突當下緊張氣氛的句子：",
                "chunks": ["原本輕鬆愉快的", "下午茶聚會，", "竟因為一句無心之言", "陷入了尷尬的沉默。"],
                "explain": "透過氣氛的反差凸顯「衝突點」的發生。",
                "tag": "L11-句子重組"
            }
        ],
        "rhetoric_classify": {
            "id": "L11_RC_1",
            "prompt": "請分辨下列敘述屬於「火上加油的溝通」還是「化解衝突的溝通」：",
            "categories": ["火上加油（衝突升級）", "化解衝突（理性溝通）"],
            "items": [
                {"text": "未經求證就直接指責對方「你就是故意的！」", "category": "火上加油（衝突升級）"},
                {"text": "先深呼吸，用「我感覺……」說出自己的擔心", "category": "化解衝突（理性溝通）"},
                {"text": "賭氣轉頭不理人，讓場面持續僵持", "category": "火上加油（衝突升級）"},
                {"text": "專心傾聽對方的解釋，找出誤會的源頭", "category": "化解衝突（理性溝通）"}
            ],
            "explain": "良好溝通的關鍵是「對事不對人」、先傾聽再表達感受。",
            "tag": "L11-衝突溝通判讀"
        },
        "story_order": {
            "id": "L11_ST_1",
            "prompt": "請依小說／故事常見的「衝突四階段」排列〈下午茶風波〉情節：",
            "steps": [
                "【開端】好友們歡喜相約享用精緻的下午茶點心。",
                "【衝突爆發】因為餐桌細節與言語誤會，雙方產生不快與爭執。",
                "【轉折思考】冷靜下來後，彼此回憶相處的善意並試著換位思考。",
                "【和解收尾】坦誠道歉並解開心結，友誼經過考驗後更加堅定。"
            ],
            "explain": "故事結構依序為：開端鋪陳 → 衝突爆發 → 轉折省思 → 和解收尾。",
            "tag": "L11-故事結構排序"
        }
    },
    "06_第12課_橘子": {
        "sentence_orders": [
            {
                "id": "L12_SO_1",
                "prompt": "請重組描寫〈橘子〉中蘊含親情滋味的句子：",
                "chunks": ["那顆微酸帶甜的橘子，", "不僅解了旅途的渴，", "更包裹著家人", "無聲卻深厚的愛。"],
                "explain": "以具體的「橘子」作為情感載體（藉物抒情）。",
                "tag": "L12-句子重組"
            },
            {
                "id": "L12_SO_2",
                "prompt": "請重組描寫人物動作與神態的句子：",
                "chunks": ["他小心翼翼地", "剝開金黃色的橘皮，", "把最飽滿的那幾瓣", "遞到了我的手中。"],
                "explain": "透過「小心翼翼」、「遞到手中」等動作細節展現疼愛。",
                "tag": "L12-句子重組"
            }
        ],
        "rhetoric_classify": {
            "id": "L12_RC_1",
            "prompt": "請將下列相反詞／對應概念正確歸類：",
            "categories": ["外觀與動作描寫", "內心情感與體悟"],
            "items": [
                {"text": "粗糙的雙手細心地將橘子一瓣一瓣剝好", "category": "外觀與動作描寫"},
                {"text": "直到長大後，才懂那份沈甸甸的牽掛", "category": "內心情感與體悟"},
                {"text": "金黃飽滿的果實整齊排列在竹籃裡", "category": "外觀與動作描寫"},
                {"text": "嘴裡嚐到的是酸甜，心裡湧現的是感謝", "category": "內心情感與體悟"}
            ],
            "explain": "寫作時將「具體動作／外貌」與「內心感受」交織，文章會更動人。",
            "tag": "L12-寫作技巧辨析"
        },
        "story_order": {
            "id": "L12_ST_1",
            "prompt": "請依「藉物抒情」的寫作脈絡排出〈橘子〉的閱讀順序：",
            "steps": [
                "觀察橘子的色澤、香氣與果實成長的樣貌。",
                "回憶家人採收、挑選並遞上橘子的溫馨畫面。",
                "體會長輩不擅言詞，卻把關愛藏在生活細節裡。",
                "將橘子的酸甜滋味昇華為對親情與土地的感恩。"
            ],
            "explain": "由「物」寫到「人」，最後昇華為「情」，是經典的藉物抒情脈絡。",
            "tag": "L12-課文脈絡排序"
        }
    },
    "07_學習地圖三四與閱讀階梯二": {
        "sentence_orders": [
            {
                "id": "LF_SO_1",
                "prompt": "請重組區分「事實」與「觀點」的閱讀心法：",
                "chunks": ["閱讀文章時，", "要先分辨客觀的事實，", "再獨立思考作者的觀點", "是否合理有據。"],
                "explain": "學習地圖三核心能力：區分事實（可查證）與觀點（個人想法）。",
                "tag": "總複習-閱讀策略"
            },
            {
                "id": "LF_SO_2",
                "prompt": "請重組「設問修辭」三種類型的判斷口訣：",
                "chunks": ["有問無答是懸問，", "自問自答是提問，", "答案就在問題反面", "則是激問。"],
                "explain": "學習地圖四重點：設問分為懸問、提問、激問三種。",
                "tag": "總複習-設問修辭"
            }
        ],
        "rhetoric_classify": {
            "id": "LF_RC_1",
            "prompt": "請將下列例句正確分類至「提問（自問自答）」或「激問（答案在反面）」：",
            "categories": ["提問（自問自答）", "激問（答案在反面）"],
            "items": [
                {"text": "什麼是真正的勇氣？就是明知困難仍選擇誠實面對。", "category": "提問（自問自答）"},
                {"text": "難道不經查證就隨意批評別人，是負責任的行為嗎？", "category": "激問（答案在反面）"},
                {"text": "要如何兼顧安全與專心？只要進校門交給老師保管就行了。", "category": "提問（自問自答）"},
                {"text": "如果不努力複習，期末考怎麼能拿高分呢？", "category": "激問（答案在反面）"}
            ],
            "explain": "「提問」會在問句後自己說出答案；「激問」用反問語氣強調肯定或否定的答案。",
            "tag": "總複習-設問分類"
        },
        "story_order": {
            "id": "LF_ST_1",
            "prompt": "請排出高年級「深度閱讀四步驟」的正確順序：",
            "steps": [
                "掃描標題與關鍵詞，預測文章主題與體裁（寓言／小說／論說）。",
                "劃記時間、人物與轉折事件，梳理文章脈絡。",
                "區分文中的客觀「事實」與作者的「觀點」，並賞析修辭。",
                "結合生活經驗，提出自己有根據的看法與反思。"
            ],
            "explain": "預測 → 梳理脈絡 → 批判辨析 → 延伸反思，是六上閱讀階梯的核心策略。",
            "tag": "總複習-閱讀步驟"
        }
    }
}

ISLAND_META = {
    "01_第07課_大小剛好的鞋子": {
        "id": "island_07", "lessonNum": 7, "name": "鞋匠溫情島",
        "lessonTitle": "第 7 課《大小剛好的鞋子》",
        "subtitle": "尊重多元文化，不以單一常識評斷他人",
        "theme": {"primary": "#e07a5f", "secondary": "#f2cc8f", "accent": "#f4a261", "pos": [-13, 0, -5], "kind": "shoes"}
    },
    "02_第08課_狐假虎威": {
        "id": "island_08", "lessonNum": 8, "name": "百獸迷霧森林島",
        "lessonTitle": "第 8 課《狐假虎威》",
        "subtitle": "看穿虛張聲勢，辨析《戰國策》文言智慧",
        "theme": {"primary": "#2d6a4f", "secondary": "#74c69d", "accent": "#d97706", "pos": [-8, 0.3, 6], "kind": "forest"}
    },
    "03_第09課_空城計": {
        "id": "island_09", "lessonNum": 9, "name": "西城諸葛古城島",
        "lessonTitle": "第 9 課《空城計》",
        "subtitle": "臨危不亂的心理戰與三國古典名著魅力",
        "theme": {"primary": "#4a5568", "secondary": "#cbd5e1", "accent": "#e53e3e", "pos": [0, 0.5, 10], "kind": "castle"}
    },
    "04_第10課_耶誕節": {
        "id": "island_10", "lessonNum": 10, "name": "雪夜暖心耶誕島",
        "lessonTitle": "第 10 課《耶誕節》",
        "subtitle": "雪夜映襯下的暖心祝福與真誠關懷",
        "theme": {"primary": "#2b6cb0", "secondary": "#ebf8ff", "accent": "#38a169", "pos": [8, 0.3, 6], "kind": "xmas"}
    },
    "05_第11課_下午茶風波": {
        "id": "island_11", "lessonNum": 11, "name": "英倫茶香莊園島",
        "lessonTitle": "第 11 課《下午茶風波》",
        "subtitle": "化解衝突誤會，學會傾聽與換位思考",
        "theme": {"primary": "#9f7aea", "secondary": "#faf5ff", "accent": "#ed64a6", "pos": [13, 0, -5], "kind": "tea"}
    },
    "06_第12課_橘子": {
        "id": "island_12", "lessonNum": 12, "name": "暖陽橘園豐收島",
        "lessonTitle": "第 12 課《橘子》",
        "subtitle": "品嚐酸甜果實裡無聲卻深厚的親情",
        "theme": {"primary": "#dd6b20", "secondary": "#feebc8", "accent": "#48bb78", "pos": [4.5, 0.2, -10.5], "kind": "orange"}
    },
    "07_學習地圖三四與閱讀階梯二": {
        "id": "island_final", "lessonNum": 99, "name": "期末總決戰燈塔",
        "lessonTitle": "總決戰《學習地圖三四與閱讀階梯二》",
        "subtitle": "征服六座學習島後點亮燈塔，挑戰跨課綜合素養！",
        "theme": {"primary": "#ecc94b", "secondary": "#fefcbf", "accent": "#3182ce", "pos": [0, 1.2, 0], "kind": "lighthouse"}
    }
}


PREFIX_TO_LESSON_KEY = {
    "01_第07課_大小剛好的鞋子": "L07",
    "02_第08課_狐假虎威": "L08",
    "03_第09課_空城計": "L09",
    "04_第10課_耶誕節": "L10",
    "05_第11課_下午茶風波": "L11",
    "06_第12課_橘子": "L12",
}


def load_lesson_vocab_data():
    """從 左右為難/data/lessons_07_09.js 與 lessons_10_12.js 載入各課生字題庫"""
    js_code = (
        "global.window={};"
        "require('./左右為難/data/lessons_07_09.js');"
        "require('./左右為難/data/lessons_10_12.js');"
        "console.log(JSON.stringify(window.EXTRA_VOCAB_DATA));"
    )
    out = subprocess.check_output(["node", "-e", js_code], cwd=ROOT_DIR, encoding="utf-8")
    return json.loads(out)


def build_vocab_typo_items(exam_prefix, vocab_list):
    """以該課「生字」為主體建立抓錯別字偵探題目"""
    items = []
    for entry in vocab_list:
        correct = entry["char"]
        wrong = entry["wrong"]
        # 挑選只含一個 {?} 且句中未出現 wrong 的句子，避免一題多個錯字或混淆
        chosen_tpl = None
        for s in entry.get("sentences", []):
            if s.count("{?}") == 1 and wrong not in s:
                chosen_tpl = s
                break
        if not chosen_tpl:
            continue

        sentence = chosen_tpl.replace("{?}", wrong)
        distractors = [c for c in CHAR_DISTRACTORS.get(correct, []) if c != correct and c != wrong]
        choices = [correct, wrong] + distractors[:2]
        for fallback in ["因", "由", "成", "為", "的", "得"]:
            if len(choices) >= 4:
                break
            if fallback not in choices:
                choices.append(fallback)

        items.append({
            "id": f"{exam_prefix}_VTYPO_{len(items)+1}",
            "type": "typo_hunter",
            "sentence": sentence,
            "wrong": wrong,
            "correct": correct,
            "choices": sorted(choices[:4]),
            "explain": f"本課生字「{correct}」：正確寫法為「{correct}」，勿誤寫成「{wrong}」。（原句：{chosen_tpl.replace('{?}', correct)}）",
            "tag": f"生字改錯（{correct}）"
        })
        if len(items) >= 6:
            break
    return items


def build_typo_items(exam_prefix, sec):
    items = []
    for idx, it in enumerate(sec.get("items", [])):
        correct = it["correct"]
        wrong = it["wrong"]
        assert wrong in it["sentence"], f"{exam_prefix} 改錯字題目未包含錯字「{wrong}」：{it['sentence']}"
        distractors = [c for c in CHAR_DISTRACTORS.get(correct, ["的", "得", "地"]) if c != correct and c != wrong]
        choices = [correct, wrong] + distractors[:2]
        # 確保有 4 個不重複選項
        for fallback in ["因", "由", "成", "為"]:
            if len(choices) >= 4:
                break
            if fallback not in choices:
                choices.append(fallback)
        items.append({
            "id": f"{exam_prefix}_TYPO_{idx+1}",
            "type": "typo_hunter",
            "sentence": it["sentence"],
            "wrong": wrong,
            "correct": correct,
            "choices": sorted(choices),
            "explain": it.get("explain", ""),
            "tag": "錯別字抓蟲"
        })
    return items


CURATED_MATCH_BOARDS = {
    "01_第07課_大小剛好的鞋子": [
        [
            {"left": "（　）甸（ㄇㄧㄢˇ）", "right": "緬", "explain": "「緬」甸（ㄇㄧㄢˇ），東南亞國家。"},
            {"left": "腳「踝」", "right": "ㄏㄨㄞˊ", "explain": "腳「踝」讀作ㄏㄨㄞˊ。"},
            {"left": "呢（　）（ㄖㄨㄥˊ）", "right": "絨", "explain": "呢「絨」（ㄖㄨㄥˊ）為糸部。"},
            {"left": "（　）起雨水（ㄐㄧㄢˋ）", "right": "濺", "explain": "「濺」（ㄐㄧㄢˋ）水部，表液體飛散。"}
        ],
        [
            {"left": "下（　）（ㄅㄞˇ）", "right": "襬", "explain": "「襬」（ㄅㄞˇ）衣部，指衣服下緣。"},
            {"left": "「弄」溼", "right": "ㄋㄨㄥˋ", "explain": "「弄」溼讀作ㄋㄨㄥˋ。"},
            {"left": "（　）光（ㄧㄤˇ）", "right": "仰", "explain": "「仰」光（ㄧㄤˇ）為緬甸大城。"},
            {"left": "腳跟「著」地", "right": "ㄓㄨㄛˊ", "explain": "「著」地讀作ㄓㄨㄛˊ（接觸）。"}
        ]
    ],
    "02_第08課_狐假虎威": [
        [
            {"left": "《戰國（　）》（ㄘㄜˋ）", "right": "策", "explain": "《戰國「策」》（ㄘㄜˋ）。"},
            {"left": "「劉」向", "right": "ㄌㄧㄡˊ", "explain": "西漢「劉」向讀作ㄌㄧㄡˊ。"},
            {"left": "編（　）（ㄗㄨㄢˇ）", "right": "纂", "explain": "編「纂」（ㄗㄨㄢˇ），編輯整理。"},
            {"left": "「寓」言", "right": "ㄩˋ", "explain": "「寓」言讀作ㄩˋ。"}
        ],
        [
            {"left": "（　）蚌相爭（ㄩˋ）", "right": "鷸", "explain": "「鷸」（ㄩˋ）蚌相爭。"},
            {"left": "威名顯「赫」", "right": "ㄏㄜˋ", "explain": "顯「赫」讀作ㄏㄜˋ。"},
            {"left": "（　）懼不已（ㄨㄟˋ）", "right": "畏", "explain": "「畏」（ㄨㄟˋ）懼，害怕的意思。"},
            {"left": "（　）猾的狐狸（ㄐㄧㄠˇ）", "right": "狡", "explain": "「狡」（ㄐㄧㄠˇ）猾，犬部。"}
        ]
    ],
    "03_第09課_空城計": [
        [
            {"left": "街（　）失守（ㄊㄧㄥˊ）", "right": "亭", "explain": "街「亭」（ㄊㄧㄥˊ），三國地名。"},
            {"left": "僅（　）殘兵（ㄕㄥˋ）", "right": "剩", "explain": "僅「剩」（ㄕㄥˋ），留存。"},
            {"left": "西城「縣」", "right": "ㄒㄧㄢˋ", "explain": "「縣」讀作ㄒㄧㄢˋ。"},
            {"left": "司馬「懿」", "right": "ㄧˋ", "explain": "司馬「懿」讀作ㄧˋ。"}
        ],
        [
            {"left": "（　）國大軍（ㄨㄟˋ）", "right": "魏", "explain": "「魏」（ㄨㄟˋ）國，三國之一。"},
            {"left": "軍旗（　）幟（ㄑㄧˊ）", "right": "旗", "explain": "「旗」幟（ㄑㄧˊ ㄓˋ）。"},
            {"left": "堅守「崗」位", "right": "ㄍㄤˇ", "explain": "「崗」位讀作ㄍㄤˇ。"},
            {"left": "（　）若違抗（ㄊㄤˇ）", "right": "倘", "explain": "「倘」（ㄊㄤˇ）若，假使。"}
        ]
    ],
    "04_第10課_耶誕節": [
        [
            {"left": "（　）誕節（ㄧㄝˊ）", "right": "耶", "explain": "「耶」（ㄧㄝˊ）誕節。"},
            {"left": "「郊」區", "right": "ㄐㄧㄠ", "explain": "「郊」區讀作ㄐㄧㄠ。"},
            {"left": "（　）祥的笑容（ㄘˊ）", "right": "慈", "explain": "「慈」（ㄘˊ）祥，和藹仁慈。"},
            {"left": "「壁」爐火光", "right": "ㄅㄧˋ", "explain": "「壁」爐讀作ㄅㄧˋ。"}
        ],
        [
            {"left": "（　）啪作響（ㄆㄧ）", "right": "劈", "explain": "「劈」（ㄆㄧ）啪作響。"},
            {"left": "「零」用錢", "right": "ㄌㄧㄥˊ", "explain": "「零」用錢讀作ㄌㄧㄥˊ。"},
            {"left": "「厭」倦", "right": "ㄧㄢˋ", "explain": "「厭」倦讀作ㄧㄢˋ。"},
            {"left": "（　）貴的祝福（ㄓㄣ）", "right": "珍", "explain": "「珍」（ㄓㄣ）貴。"}
        ]
    ],
    "05_第11課_下午茶風波": [
        [
            {"left": "（　）紅層層（ㄈㄥ）", "right": "楓", "explain": "「楓」（ㄈㄥ）紅，木部。"},
            {"left": "（　）復活潑（ㄏㄨㄟ）", "right": "恢", "explain": "「恢」（ㄏㄨㄟ）復，豎心旁。"},
            {"left": "活「潑」", "right": "ㄆㄛ", "explain": "活「潑」讀作ㄆㄛ。"},
            {"left": "草（　）果汁（ㄇㄟˊ）", "right": "莓", "explain": "草「莓」（ㄇㄟˊ），艸部。"}
        ],
        [
            {"left": "（　）頭發燙（ㄜˊ）", "right": "額", "explain": "「額」（ㄜˊ）頭，頁部。"},
            {"left": "「釀」成誤會", "right": "ㄋㄧㄤˋ", "explain": "「釀」成讀作ㄋㄧㄤˋ。"},
            {"left": "（　）醉其中（ㄍㄨㄢˋ）", "right": "灌", "explain": "「灌」（ㄍㄨㄢˋ）醉，水部。"},
            {"left": "嘴（　）乾澀（ㄔㄨㄣˊ）", "right": "脣", "explain": "嘴「脣」（ㄔㄨㄣˊ），肉部。"}
        ]
    ],
    "06_第12課_橘子": [
        [
            {"left": "車（　）裡（ㄒㄧㄤ）", "right": "廂", "explain": "車「廂」（ㄒㄧㄤ），广部。"},
            {"left": "「臉」頰通紅", "right": "ㄌㄧㄢˇ", "explain": "「臉」頰讀作ㄌㄧㄢˇ。"},
            {"left": "包（　）（ㄈㄨˊ）", "right": "袱", "explain": "包「袱」（ㄈㄨˊ），衣部。"},
            {"left": "凍（　）（ㄔㄨㄤ）", "right": "瘡", "explain": "凍「瘡」（ㄔㄨㄤ），疒部。"}
        ],
        [
            {"left": "狼（　）不堪（ㄅㄟˋ）", "right": "狽", "explain": "狼「狽」（ㄅㄟˋ），犬部，形容困窘。"},
            {"left": "感覺疲「憊」", "right": "ㄅㄟˋ", "explain": "疲「憊」讀作ㄅㄟˋ，心部。"},
            {"left": "「淒」涼風聲", "right": "ㄑㄧ", "explain": "「淒」涼讀作ㄑㄧ。"},
            {"left": "（　）道出口（ㄙㄨㄟˋ）", "right": "隧", "explain": "「隧」（ㄙㄨㄟˋ）道，阜部。"}
        ]
    ],
    "07_學習地圖三四與閱讀階梯二": [
        [
            {"left": "《（　）鳥集》（ㄆㄧㄠ）", "right": "漂", "explain": "泰戈爾《「漂」鳥集》（ㄆㄧㄠ）。"},
            {"left": "（　）思片刻（ㄔㄣˊ）", "right": "沉", "explain": "「沉」（ㄔㄣˊ）思。"},
            {"left": "「寂」靜無聲", "right": "ㄐㄧˋ", "explain": "「寂」靜讀作ㄐㄧˋ。"},
            {"left": "（　）孔之中（ㄊㄨㄥˊ）", "right": "瞳", "explain": "「瞳」（ㄊㄨㄥˊ）孔，目部。"}
        ],
        [
            {"left": "「豁」然開朗", "right": "ㄏㄨㄛˋ", "explain": "「豁」然開朗讀作ㄏㄨㄛˋ。"},
            {"left": "人生（　）思（ㄓㄜˊ）", "right": "哲", "explain": "「哲」（ㄓㄜˊ）思，智慧的思考。"},
            {"left": "（　）言故事（ㄩˋ）", "right": "寓", "explain": "「寓」（ㄩˋ）言故事。"},
            {"left": "字裡行間「推」敲", "right": "ㄊㄨㄟ", "explain": "「推」敲讀作ㄊㄨㄟ。"}
        ]
    ]
}


def build_match_boards(exam_prefix, sec):
    curated = CURATED_MATCH_BOARDS.get(exam_prefix, [])
    boards = []
    for idx, chunk in enumerate(curated):
        boards.append({
            "id": f"{exam_prefix}_MATCH_{idx+1}",
            "type": "match_pairs",
            "prompt": "請將左側的「完整詞語」與右側正確的「國字／注音」配對連起來：",
            "pairs": chunk,
            "explain": " | ".join(p["explain"] for p in chunk),
            "tag": "字音字形配對"
        })
    return boards


def build_drag_fill_boards(exam_prefix, sec):
    items = sec.get("items", [])
    boards = []
    # 每 4 題組成一個拖曳填空板
    for b_idx in range(0, len(items), 4):
        chunk = items[b_idx:b_idx + 4]
        if len(chunk) < 2:
            continue
        blanks = []
        bank = []
        explains = []
        for c in chunk:
            if "before" in c and "after" in c:
                blanks.append({"before": c["before"], "after": c["after"], "ans": c["ans"]})
                bank.append(c["ans"])
                if c.get("explain"):
                    explains.append(f"【{c['ans']}】{c['explain']}")
        if blanks:
            boards.append({
                "id": f"{exam_prefix}_DRAG_{len(boards)+1}",
                "type": "drag_fill",
                "prompt": "請將下方語詞／成語卡片拖曳（或點選）填入最適合的句子空格中：",
                "bank": sorted(list(set(bank))),
                "blanks": blanks,
                "explain": "；".join(explains),
                "tag": "語詞成語填空"
            })
    return boards


def build_reading_qa(exam_prefix, sections):
    qa_list = []
    for sec in sections:
        if sec.get("type") == "reading":
            passage_title = sec.get("passage_title", "課文閱讀理解")
            passage = "\n".join(sec.get("passage", []))
            for idx, it in enumerate(sec.get("items", [])):
                if "options" in it:  # 有選項的情境問答
                    qa_list.append({
                        "id": f"{exam_prefix}_READ_{idx+1}",
                        "type": "reading_qa",
                        "passageTitle": passage_title,
                        "passage": passage,
                        "question": it["q"],
                        "options": it["options"],
                        "ans": it["ans"],
                        "explain": it.get("explain", ""),
                        "tag": "閱讀理解"
                    })
        elif sec.get("type") == "choice":
            # 挑出非字音字形的課文理解題（最多 3 題）
            count = 0
            for idx, it in enumerate(sec.get("items", [])):
                if "字音" in it["q"] or "錯別字" in it["q"] or "注音" in it["q"]:
                    continue
                qa_list.append({
                    "id": f"{exam_prefix}_CHOICE_{len(qa_list)+1}",
                    "type": "reading_qa",
                    "passageTitle": "課文重點深度檢核",
                    "passage": "",
                    "question": it["q"],
                    "options": it["options"],
                    "ans": it["ans"],
                    "explain": it.get("explain", ""),
                    "tag": "課文文意"
                })
                count += 1
                if count >= 3:
                    break
    return qa_list


def main():
    vocab_db = load_lesson_vocab_data()
    islands = []
    for exam in gre.EXAMS:
        prefix = exam["prefix"]
        meta = ISLAND_META[prefix]
        custom = CUSTOM_STAGE_ACTIVITIES[prefix]

        lkey = PREFIX_TO_LESSON_KEY.get(prefix)
        typo_items = build_vocab_typo_items(prefix, vocab_db[lkey]) if lkey and lkey in vocab_db else []
        match_boards = []
        drag_boards = []

        for sec in exam["sections"]:
            stype = sec.get("type")
            if stype == "typo" and not typo_items:
                typo_items.extend(build_typo_items(prefix, sec))
            elif stype == "word_zhuyin":
                match_boards.extend(build_match_boards(prefix, sec))
            elif stype == "word_bank":
                drag_boards.extend(build_drag_fill_boards(prefix, sec))

        # 若某課沒有 word_bank（如第8/11課字義辨析），用該課 choice 的詞義或補充題補足
        if not drag_boards:
            for sec in exam["sections"]:
                if sec.get("type") == "word_bank_custom" or (sec.get("items") and "before" in sec["items"][0]):
                    drag_boards.extend(build_drag_fill_boards(prefix, sec))

        reading_items = build_reading_qa(prefix, exam["sections"])

        # 組裝三階關卡（第一關：4～5 題生字改錯 + 2 組連連看）
        stage1_questions = []
        stage1_questions.extend(typo_items[:5])
        stage1_questions.extend(match_boards[:2])

        stage2_questions = []
        stage2_questions.extend(drag_boards[:2])
        for so in custom["sentence_orders"]:
            stage2_questions.append({"type": "sentence_order", **so})
        stage2_questions.append({"type": "rhetoric_classify", **custom["rhetoric_classify"]})

        stage3_questions = []
        stage3_questions.append({"type": "story_order", **custom["story_order"]})
        stage3_questions.extend(reading_items[:4])

        islands.append({
            **meta,
            "stages": [
                {
                    "stageNum": 1,
                    "title": "第一關：基礎字詞大掃蕩",
                    "desc": "抓出藏在句子裡的錯別字，並完成字音字形連連看！",
                    "questions": stage1_questions
                },
                {
                    "stageNum": 2,
                    "title": "第二關：語詞修辭實驗室",
                    "desc": "活用語詞拖曳填空、句子重組與修辭／概念分類！",
                    "questions": stage2_questions
                },
                {
                    "stageNum": 3,
                    "title": "第三關：課文脈絡與閱讀決戰",
                    "desc": "排出正確課文脈絡並破解情境閱讀理解，插旗征服島嶼！",
                    "questions": stage3_questions
                }
            ]
        })

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        f.write("// 自動生成之六年級上學期國語期末考 3D 學習島題庫\n")
        f.write("window.ISLAND_DATA = ")
        json.dump(islands, f, ensure_ascii=False, indent=2)
        f.write(";\n")

    print(f"[OK] Generated {OUT_PATH} with {len(islands)} islands:")
    for isl in islands:
        counts = [len(s["questions"]) for s in isl["stages"]]
        print(f"  - {isl['name']} ({isl['lessonTitle']}): stages={counts}")


if __name__ == "__main__":
    main()
