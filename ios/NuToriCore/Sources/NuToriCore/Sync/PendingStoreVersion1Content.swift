public import Foundation

// 送り待ちの置き場の版 1 は種類の名前を持たず、中身の形だけで体重記録とアカウントの設定を見分けていた
public enum PendingStoreVersion1Content {
    public static func kindName(of content: Data) -> RecordKindName? {
        let decoder = JSONDecoder()
        if (try? decoder.decode(WeightRecordWrite.Stored.self, from: content)) != nil {
            return WeightRecordWrite.kindName
        }
        if (try? decoder.decode(AccountSettingsWrite.Stored.self, from: content)) != nil {
            return AccountSettingsWrite.kindName
        }
        return nil
    }
}
