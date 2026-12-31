public import Foundation

public struct ShopPublication: Hashable, Sendable {
    public let shop: String
    public let tableURL: URL
    public let checkedAt: Date

    public init(shop: String, tableURL: URL, checkedAt: Date) {
        self.shop = shop
        self.tableURL = tableURL
        self.checkedAt = checkedAt
    }
}
