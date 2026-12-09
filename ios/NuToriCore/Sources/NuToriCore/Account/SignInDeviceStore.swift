public protocol SignInDeviceStore: Sendable {
    /// 入れ直したあとの最初の起動かを見分けるための印。キーチェーンはアプリを消しても残る
    func hasOpenedBefore() async throws -> Bool
    func markOpened() async throws

    func signedInAccount() async throws -> SignedInAccount?
    func save(_ account: SignedInAccount) async throws

    func hasSignInAgainMark() async throws -> Bool
    func setSignInAgainMark() async throws
    func clearSignInAgainMark() async throws

    func eraseAccountBoundState() async throws
}
