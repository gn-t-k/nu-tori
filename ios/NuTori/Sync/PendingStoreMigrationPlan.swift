import Foundation
import NuToriCore
import SwiftData

/// 送り待ちの置き場だけが移行を持つ。キャッシュの置き場は持たない（ADR-0022）
nonisolated enum PendingStoreMigrationPlan: SchemaMigrationPlan {
    static var schemas: [any VersionedSchema.Type] {
        [PendingStoreSchemaV1.self, PendingStoreSchemaV2.self]
    }

    static var stages: [MigrationStage] {
        [versionOneToTwo]
    }

    /// 種類を名前の型（`RecordKindName`）にせず印の文字列にするのは、SwiftData の移行（`MigrationStage`）の処理がアプリへ結果を返せず、読めなかったことを行に書いて残すしかないため
    static let unreadableKind = ""

    @MainActor static func dropUnreadableRows(in context: ModelContext) throws -> Bool {
        let rows = try context.fetch(FetchDescriptor<PendingStoreSchemaV2.PendingWriteRow>())
            .filter { RecordKindName(rawValue: $0.kind) == nil }
        for row in rows {
            context.delete(row)
        }
        if !rows.isEmpty {
            try context.save()
        }
        return !rows.isEmpty
    }

    private static var versionOneToTwo: MigrationStage {
        .custom(
            fromVersion: PendingStoreSchemaV1.self,
            toVersion: PendingStoreSchemaV2.self,
            willMigrate: nil,
            didMigrate: { context in
                let rows = try context.fetch(
                    FetchDescriptor<PendingStoreSchemaV2.PendingWriteRow>())
                for row in rows {
                    row.kind =
                        PendingWriteContent.kindName(ofVersion1Content: row.content)?.rawValue
                        ?? unreadableKind
                }
                try context.save()
            }
        )
    }
}
