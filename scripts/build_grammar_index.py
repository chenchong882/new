"""Build the teacher's cross-student grammar index from the lesson files."""

import argparse
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "data" / "grammar-index.json"

# 各教材共用同一組搜尋別名；顯示名稱取自該課的 grammar_tags。
ALIASES = {
    "現在簡單式": ["簡單現在式", "一般現在式", "現在式", "simple present", "present simple"],
    "第三人稱單數": ["三單", "third person singular"],
    "過去簡單式": ["簡單過去式", "一般過去式", "過去式", "simple past", "past simple"],
    "過去進行式": ["過去進行時", "past continuous", "past progressive", "was/were + V-ing"],
    "未來式": ["未來簡單式", "will", "be going to", "future tense"],
    "現在完成式": ["現在完成時", "present perfect", "have/has + p.p.", "have + p.p.", "has + p.p."],
    "過去完成式": ["過去完成時", "past perfect", "had + p.p."],
    "be 動詞過去式": ["was", "were"],
    "for 與 since": ["for/since"],
    "been to 與 gone to": ["have been to", "have gone to"],
    "被動語態": ["被動式", "passive voice", "be + p.p.", "be + 過去分詞"],
    "情態助動詞 can": ["能力", "can/can't", "modal verb"],
    "連綴動詞": ["連繫動詞", "linking verb"],
    "使役動詞": ["causative verb"],
    "授與動詞": ["授予動詞", "雙受詞", "double object"],
    "花費動詞": ["spend", "cost", "take"],
    "片語動詞": ["phrasal verb"],
    "情緒動詞與分詞形容詞": ["情緒形容詞", "情感形容詞", "-ed/-ing 形容詞"],
    "頻率副詞": ["次數副詞", "adverbs of frequency"],
    "不定詞": ["不定式", "infinitive", "to V"],
    "疑問詞＋不定詞": ["疑問詞 + to V", "wh + to V"],
    "動名詞": ["gerund", "V-ing"],
    "介系詞後接動名詞": ["介系詞 + V-ing", "preposition + gerund"],
    "動名詞作主詞": ["V-ing 作主詞", "gerund"],
    "虛主詞 it": ["假主詞", "形式主詞", "虛主詞"],
    "間接問句": ["間接疑問句", "嵌入問句", "indirect question", "embedded question"],
    "名詞子句": ["名詞性子句", "noun clause"],
    "that 名詞子句": ["名詞性子句", "noun clause", "that clause"],
    "主格關係代名詞": ["關係子句", "形容詞子句", "relative clause", "relative pronoun"],
    "受格關係代名詞": ["關係子句", "形容詞子句", "relative clause", "relative pronoun"],
    "非限定關係子句": ["非限定用法", "非限定關係代名詞", "非限制性關係子句", "nonrestrictive relative clause"],
    "關係副詞": ["relative adverb"],
    "與現在事實相反的假設語氣": ["假設法", "假設語氣過去式", "second conditional"],
    "if 條件句": ["條件子句", "conditional clause"],
    "因果連接詞": ["because", "so", "原因與結果"],
    "時間連接詞": ["時間副詞子句", "時間子句", "when", "before", "after"],
    "不定冠詞": ["a/an", "indefinite article"],
    "祈使句": ["imperative"],
    "地方介系詞": ["位置介系詞", "地點介系詞", "prepositions of place"],
    "指示詞": ["指示代名詞", "this/that", "these/those", "demonstrative"],
    "反身代名詞": ["反身代詞", "reflexive pronoun"],
    "所有格代名詞": ["名詞性所有格", "possessive pronoun"],
    "There be 存在句": ["there is", "there are", "存在句"],
    "天氣問答": ["詢問天氣", "weather"],
}


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def build_index():
    rows = []
    for student in read_json(ROOT / "students.json"):
        student_id = student["id"]
        folder = ROOT / "data" / student_id
        if not folder.is_dir():
            raise ValueError(f"{folder} 找不到學生資料夾")
        for path in sorted(folder.glob("*.json")):
            if path.name == "lessons.json":
                continue
            unit = read_json(path)["units"][path.stem]
            tags = unit.get("grammar_tags")
            if not isinstance(tags, list) or not all(
                isinstance(tag, str) and tag and tag == tag.strip() for tag in tags
            ):
                raise ValueError(f"{path} 的 grammar_tags 必須是文法名稱陣列")
            if len(tags) != len(set(tags)):
                raise ValueError(f"{path} 有重複的文法標籤")
            keywords = [word for tag in tags for word in ALIASES.get(tag, ())]
            # 課內重點能區分同主題的教材，例如只有部分「花費動詞」課有教 pay。
            if tags:
                grammar = unit.get("grammar", {})
                for section, field in (("notes", "title"), ("tips", "label")):
                    for item in grammar.get(section, []):
                        label = item.get(field)
                        if isinstance(label, str) and label.strip() and label.strip() not in tags:
                            keywords.append(label.strip())
            rows.append({
                "student": student_id,
                "code": path.stem,
                "title": unit.get("title") or path.stem,
                "tags": tags,
                "keywords": list(dict.fromkeys(keywords)),
            })
    return rows


def main():
    parser = argparse.ArgumentParser(description="從所有學生的歷年教材更新文法搜尋索引")
    parser.add_argument("--check", action="store_true", help="核對既有索引是否與教材一致")
    args = parser.parse_args()
    rows = build_index()
    content = json.dumps(rows, ensure_ascii=False, indent=2) + "\n"
    if args.check:
        if not INDEX.exists() or INDEX.read_text(encoding="utf-8") != content:
            parser.exit(1, "索引需更新，請執行 python3 scripts/build_grammar_index.py\n")
    else:
        INDEX.write_text(content, encoding="utf-8")
    print(f"共 {len(rows)} 份教材，其中 {sum(bool(row['tags']) for row in rows)} 份有文法標籤")


if __name__ == "__main__":
    main()
