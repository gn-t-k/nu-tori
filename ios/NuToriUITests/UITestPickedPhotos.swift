struct UITestPickedPhotos {
    let source: Source
    var loadingSeconds: Double = 0

    enum Source {
        case solidColors(count: Int)
        case files([String])
        case takenAt(exifDateTimes: [String])
    }
}
