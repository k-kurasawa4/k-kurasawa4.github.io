window.PENTARC_DATA = {
  integration: {
    googleFormUrl: "",
    spreadsheetJsonUrl: ""
  },
  areas: [
    "ペンギンエリア",
    "海獣エリア",
    "イルカプール",
    "大水槽・サンゴ礁"
  ],
  periods: [
    { key: "morning", label: "朝", range: "9–11時" },
    { key: "day", label: "昼", range: "12–14時" },
    { key: "evening", label: "夕", range: "15–17時" }
  ],
  hours: [
    { hour: 9, reports: 14, crowd: 2.0, active: 78, rest: 10, label: "朝イチ穴場・活発" },
    { hour: 10, reports: 28, crowd: 3.2, active: 85, rest: 8, label: "一番活発な時間" },
    { hour: 11, reports: 42, crowd: 4.5, active: 80, rest: 12, label: "混雑ピーク" },
    { hour: 12, reports: 38, crowd: 4.3, active: 62, rest: 25, label: "ランチ帯・混雑" },
    { hour: 13, reports: 35, crowd: 4.0, active: 45, rest: 42, label: "お昼寝タイム多め" },
    { hour: 14, reports: 31, crowd: 3.5, active: 68, rest: 22, label: "午後のえさやり狙い目" },
    { hour: 15, reports: 22, crowd: 2.2, active: 72, rest: 18, label: "ゆったり観覧の狙い目" },
    { hour: 16, reports: 15, crowd: 1.8, active: 55, rest: 30, label: "夕方スイスイ観覧" }
  ],
  creatures: [
    { id: "king-penguin", name: "キングペンギン", area: "ペンギンエリア", votes: 142, activeHour: 10, restHour: 14, feeding: "10:30 / 15:00", memo: "午前中はガラス前まで来てくれて迫力満点！午後はみんなで立って寝てました", image: "IMG_2992.webp", alt: "黄色い首元が鮮やかなキングペンギン" },
    { id: "cape-humboldt-penguin", name: "ケープ＆フンボルトペンギン", area: "ペンギンエリア", votes: 128, activeHour: 11, restHour: 13, feeding: "11:15（お散歩）", memo: "11時のお散歩タイムは列になって歩く姿が最高。昼過ぎはお腹をつけてお昼寝中", image: "IMG_2287.webp", alt: "陸場に立つフンボルトペンギン" },
    { id: "asian-small-clawed-otter", name: "コツメカワウソ", area: "海獣エリア", votes: 115, activeHour: 10, restHour: 13, feeding: "10:00 / 14:30", memo: "朝イチはガラスに手を当てて大はしゃぎ！昼は団子になって爆睡してました", image: "IMG_2878.webp", alt: "ガラスの前で前脚を合わせるコツメカワウソ" },
    { id: "commerson-dolphin", name: "カマイルカ", area: "イルカプール", votes: 98, activeHour: 11, restHour: 15, feeding: "11:30 / 14:00", memo: "ショー前の11時台からジャンプ連発。近くで見ると笑顔みたいで可愛い", image: "IMG_2699.webp", alt: "水面から大きくジャンプするイルカ" },
    { id: "rockhopper-penguin", name: "イワトビペンギン", area: "ペンギンエリア", votes: 86, activeHour: 10, restHour: 14, feeding: "10:30 / 15:00", memo: "岩場をぴょんぴょん跳ねる姿がロック！午前中の方がよく動いています", image: "IMG_3021.webp", alt: "水槽のそばに立つイワトビペンギン" },
    { id: "harbor-seal", name: "ゴマフアザラシ", area: "海獣エリア", votes: 79, activeHour: 14, restHour: 11, feeding: "14:15", memo: "午前中は岩場でゴロゴロ、14時のえさやり前後は水中をスイスイ泳いでます", image: "IMG_1895.webp", alt: "水の中からこちらを見るゴマフアザラシ" },
    { id: "bottlenose-dolphin", name: "バンドウイルカ", area: "イルカプール", votes: 74, activeHour: 14, restHour: 12, feeding: "11:30 / 14:00", memo: "午後のショー時間帯が一番ダイナミック。水中窓から見る泳ぎも速い！", image: "IMG_5992.webp", alt: "水面から顔を出すバンドウイルカ" },
    { id: "walrus", name: "セイウチ", area: "海獣エリア", votes: 63, activeHour: 13, restHour: 15, feeding: "13:30", memo: "13時半のお食事タイムの芸が面白い！お座りポーズの貫禄がすごい", image: "IMG_1862.webp", alt: "プールサイドに座るセイウチ" },
    { id: "green-sea-turtle", name: "アオウミガメ", area: "大水槽エリア", votes: 54, activeHour: 11, restHour: 16, feeding: "11:00", memo: "午前中は水面近くまで上がってくることが多いです。ゆったり癒やされます", image: "IMG_6218.webp", alt: "水中を泳ぐアオウミガメ" },
    { id: "garden-eel", name: "チンアナゴ", area: "サンゴ礁エリア", votes: 49, activeHour: 10, restHour: 15, feeding: "10:15 / 15:30", memo: "朝のエサの時間は砂から長く顔を出してゆらゆら揺れています", image: "IMG_2311.webp", alt: "砂地から体を伸ばすチンアナゴ" }
  ],
  sampleNotes: [
    { creatureId: "king-penguin", hour: 10, text: "午前中はガラス前まで来てくれて迫力満点！午後はみんなで立って寝てました" },
    { creatureId: "cape-humboldt-penguin", hour: 11, text: "11時のお散歩タイムは列になって歩く姿が最高。昼過ぎはお腹をつけてお昼寝中" },
    { creatureId: "asian-small-clawed-otter", hour: 10, text: "朝イチはガラスに手を当てて大はしゃぎ！昼は団子になって爆睡してました" }
  ]
};
