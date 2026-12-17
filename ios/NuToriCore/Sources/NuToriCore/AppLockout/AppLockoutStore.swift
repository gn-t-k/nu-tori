public protocol AppLockoutStore: Sendable {
    func lockedOutBuild() -> Int?
    func remember(lockedOutBuild build: Int)
    func forget()
}
