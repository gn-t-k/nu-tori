import NuToriCore

enum MealPhotoSelection {
    case picker
    #if DEBUG
        // 標準の写真を選ぶ画面はアプリの外のプロセスで動き、`PhotosPickerItem` もテストから作れないので、UI テストはこれで選んだことにする
        case fixed(photoCount: Int, load: @MainActor () async -> [MealPhotoOriginal])
    #endif
}
