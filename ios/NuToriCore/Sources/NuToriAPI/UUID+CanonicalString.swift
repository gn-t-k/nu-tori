public import Foundation

extension UUID {
    /// API と DB で使う UUID の文字列（小文字の正規形。RFC 9562）。サーバーは ID を文字列のまま比べ、大文字の `uuidString` を断る
    public var canonicalString: String {
        uuidString.lowercased()
    }

    #if DEBUG
        init?(canonicalString string: String) {
            guard string == string.lowercased() else { return nil }
            self.init(uuidString: string)
        }
    #endif
}
