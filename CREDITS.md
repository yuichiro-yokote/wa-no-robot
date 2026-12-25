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
- 周りの人の踊りも、同じデータの動きの記録（BVH）を人の骨組みに移したもの
- 場所：`assets/dance/`、`assets/people/people.bin`

最初から入っている曲は、この作品のために書いた音の並びをブラウザで鳴らしています。録音や既存の曲は入っていません。見る人が選んだ曲や、マイク・タブの音は、端末の中だけで調べ、保存も送信もしません。

## 周りの人

- 作品：[Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox)
- 作者：Microsoft
- ライセンス：MIT（[全文](licenses/microsoft-rocketbox-LICENSE.txt)）
- 変更した点：13人の形と画像を軽くし、手拍子・踊り・待つ動きを拍に合わせて切り出した。帽子とはちまきはこの作品で作ったもの
- 場所：`assets/people/`

## 舞台の素材

[Poly Haven](https://polyhaven.com/) の3Dモデル、画像、空の写真（すべて [CC0](https://creativecommons.org/publicdomain/zero/1.0/)）を Blender で組み、色と光を焼き込みました。夏祭りのやぐら・屋台・ちょうちん、ライブの舞台、屋上の建物・街・火山、ロボットの服は、この作品で作ったものです。

- [asphalt_02](https://polyhaven.com/a/asphalt_02)（Rob Tuytel）
- [belfast_sunset_puresky](https://polyhaven.com/a/belfast_sunset_puresky)（Greg Zaal、Dimitrios Savva、Jarod Guest）
- [boombox](https://polyhaven.com/a/boombox)（Thomas Paul Mouilleron）
- [cardboard_box_01](https://polyhaven.com/a/cardboard_box_01)（Rahul Chaudhary）
- [concrete_floor_worn_001](https://polyhaven.com/a/concrete_floor_worn_001)（Dimitrios Savva、Rico Cilliers）
- [concrete_road_barrier](https://polyhaven.com/a/concrete_road_barrier)（Amal Kumar）
- [concrete_road_barrier_02](https://polyhaven.com/a/concrete_road_barrier_02)（Amal Kumar）
- [covered_car](https://polyhaven.com/a/covered_car)（MP）
- [dry_ground_01](https://polyhaven.com/a/dry_ground_01)（Rob Tuytel）
- [exterior_aircon_unit](https://polyhaven.com/a/exterior_aircon_unit)（Monsta3D）
- [flood_lights](https://polyhaven.com/a/flood_lights)（James Ray Cock）
- [industrial_wall_lamp](https://polyhaven.com/a/industrial_wall_lamp)（Kuutti Siitonen）
- [industrial_wall_sconce](https://polyhaven.com/a/industrial_wall_sconce)（Ulan Cabanilla）
- [metal_trash_can](https://polyhaven.com/a/metal_trash_can)（GurJas Studios）
- [modern_buildings_night](https://polyhaven.com/a/modern_buildings_night)（Greg Zaal）
- [modular_chainlink_fence](https://polyhaven.com/a/modular_chainlink_fence)（James Ray Cock、Amal Kumar）
- [modular_electric_cables](https://polyhaven.com/a/modular_electric_cables)（Kuutti Siitonen）
- [modular_factory_facade](https://polyhaven.com/a/modular_factory_facade)（James Ray Cock）
- [modular_fire_escape](https://polyhaven.com/a/modular_fire_escape)（Juniix）
- [modular_metal_gutter](https://polyhaven.com/a/modular_metal_gutter)（Maxim Domnin）
- [planter_box_01](https://polyhaven.com/a/planter_box_01)（James Ray Cock）
- [plastic_crate_02](https://polyhaven.com/a/plastic_crate_02)（Fabi_G）
- [plastic_crate_03](https://polyhaven.com/a/plastic_crate_03)（Pacific Penguin）
- [plastic_monobloc_chair_01](https://polyhaven.com/a/plastic_monobloc_chair_01)（Kuutti Siitonen）
- [rollershutter_door](https://polyhaven.com/a/rollershutter_door)（MP）
- [rollershutter_window_01](https://polyhaven.com/a/rollershutter_window_01)（MP）
- [rollershutter_window_03](https://polyhaven.com/a/rollershutter_window_03)（MP）
- [spray_paint_bottles](https://polyhaven.com/a/spray_paint_bottles)（James Ray Cock）
- [street_lamp_02](https://polyhaven.com/a/street_lamp_02)（Josh Dean）
- [trashbag](https://polyhaven.com/a/trashbag)（Benny Weimer）
- [utility_box_01](https://polyhaven.com/a/utility_box_01)（James Ray Cock）
- [utility_box_02](https://polyhaven.com/a/utility_box_02)（James Ray Cock）
- [viale_giuseppe_garibaldi](https://polyhaven.com/a/viale_giuseppe_garibaldi)（Greg Zaal、Rico Cilliers）
- [wooden_barrels_01](https://polyhaven.com/a/wooden_barrels_01)（James Ray Cock）

## 歩行ポリシー

- 作品：[unitree_rl_lab](https://github.com/unitreerobotics/unitree_rl_lab) の G1 29自由度 velocity/v0（版 `4960b84732b0c2ec593dccbfe963fda1bcd7b1e3`）
- 作者：Unitree Robotics
- ライセンス：Apache License 2.0（[全文](licenses/unitree_rl_lab-LICENSE.txt)）
- 変更した点：ONNX形式から重みを取り出し、独自の並びのファイルに書き直した。重みの値は学習し直していない
- 場所：`assets/robot/walk.bin`

## ライブラリ

- [MuJoCo](https://github.com/google-deepmind/mujoco) 4.2.0（DeepMind、Apache License 2.0。[本文](LICENSE)と同じ条件）：`vendor/mujoco/`
- [three.js](https://github.com/mrdoob/three.js) 0.188.0（three.js authors、MIT。[全文](vendor/three/LICENSE)）：`vendor/three/`

舞台と服を作る作業には [Blender](https://www.blender.org/) 5.3 を、形を軽くする作業には [meshoptimizer](https://github.com/zeux/meshoptimizer)（Arseny Kapoulkine、MIT）を使いました。公開しているファイルには含まれていません。

## 参考にしたもの

[pushbot](https://github.com/xSurus/pushbot)（xSurus、MIT）を、ブラウザで G1 を動かす例として読みました。コードは写していません。

## 商標について

Unitree、G1 は Unitree Robotics の商標または製品名です。この作品は同社とは関係がなく、承認や後援を受けたものでもありません。
