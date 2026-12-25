# 使った素材とライセンス

## ロボットの形

- 作品：[MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie) の `unitree_g1`（版 `98a70c569c4c1b6da467a20012f766ee1f8dc521`）
- 作者：Unitree Robotics
- ライセンス：BSD 3-Clause（[全文](licenses/unitree_g1-LICENSE.txt)）
- 変更した点：見た目用の形を軽くして1つにまとめ、関節の駆動を足した。塗装と頭の光はこの作品で作ったもの
- 場所：`assets/robot/g1.json`、`assets/robot/g1-mesh.bin`

## 踊り

- 作品：[G1 Moves: Motion Capture Dataset for the Unitree G1 Humanoid Robot](https://huggingface.co/datasets/exptech/g1-moves)（版 `9ed267dcd6d1938e31eb4068dfead483b76f817c`）
- 作者：Mitch Chaiet（Experiential Technologies）、踊り Jasmine Coro
- ライセンス：[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- 使ったもの：`J_Dance2_Salsa`、`J_Dance4_Broadway`、`J_Dance5_Hype`、`J_Dance7_Party`、`J_Dance17_Shuffle`、`J_ShortDance14_Disco`、`J_ShortDance15_Nineties`、`J_ShortDance16_JazzWalk` の、動きの記録と学習済みポリシー
- 変更した点：動きと重みを16ビットの整数に縮め、独自の並びのファイルに書き直した。学習し直していない。踊る速さは、手拍子に合わせて変えている。曲名と日本語の名前は、この作品で付けた
- 場所：`assets/dance/`

曲は、この作品のために書いた音の並びをブラウザで鳴らしています。録音や既存の曲は使っていません。

## 歩行ポリシー

- 作品：[unitree_rl_lab](https://github.com/unitreerobotics/unitree_rl_lab) の G1 29自由度 velocity/v0（版 `4960b84732b0c2ec593dccbfe963fda1bcd7b1e3`）
- 作者：Unitree Robotics
- ライセンス：Apache License 2.0（[全文](licenses/unitree_rl_lab-LICENSE.txt)）
- 変更した点：ONNX形式から重みを取り出し、独自の並びのファイルに書き直した。重みの値は学習し直していない
- 場所：`assets/robot/walk.bin`

## ライブラリ

- [MuJoCo](https://github.com/google-deepmind/mujoco) 4.2.0（DeepMind、Apache License 2.0。[本文](LICENSE)と同じ条件）：`vendor/mujoco/`
- [three.js](https://github.com/mrdoob/three.js) 0.188.0（three.js authors、MIT。[全文](vendor/three/LICENSE)）：`vendor/three/`

形を軽くする作業には [meshoptimizer](https://github.com/zeux/meshoptimizer)（Arseny Kapoulkine、MIT）を使いました。公開しているファイルには含まれていません。

## 参考にしたもの

[pushbot](https://github.com/xSurus/pushbot)（xSurus、MIT）を、ブラウザで G1 を動かす例として読みました。コードは写していません。

## 商標について

Unitree、G1 は Unitree Robotics の商標または製品名です。この作品は同社とは関係がなく、承認や後援を受けたものでもありません。
