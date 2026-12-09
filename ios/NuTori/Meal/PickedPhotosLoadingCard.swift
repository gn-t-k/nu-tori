import NuToriCore
import SwiftUI

struct PickedPhotosLoadingCard: View {
    let photoCount: Int

    init(photoCount: Int) {
        self.photoCount = photoCount
        photos = MealCard.Photos(photoIds: (0..<photoCount).map { _ in UUID() })
    }

    private let photos: MealCard.Photos

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            photoPlace
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 6) {
                    ProgressView()
                        .controlSize(.small)
                    Text("写真を読み込んでいます…")
                }
                .font(.subheadline)
                .foregroundStyle(.secondary)
                Text("\(photoCount)枚")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .monospacedDigit()
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
            .padding()
        }
        .modifier(OwnRecordCard())
        .opacity(0.55)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("写真を読み込んでいます、\(photoCount)枚")
    }

    @ViewBuilder private var photoPlace: some View {
        switch photos {
        case .none:
            EmptyView()
        case .single:
            tile(aspectRatio: 4 / 3)
                .overlay { ProgressView() }
        case .pair(_, _, let remaining):
            HStack(spacing: 2) {
                tile(aspectRatio: 1)
                    .overlay { ProgressView() }
                tile(aspectRatio: 1)
                    .overlay {
                        if remaining > 0 {
                            Text("+\(remaining)")
                                .font(.title2)
                                .monospacedDigit()
                                .foregroundStyle(.secondary)
                        }
                    }
            }
        }
    }

    private func tile(aspectRatio: CGFloat) -> some View {
        Color(.tertiarySystemFill)
            .aspectRatio(aspectRatio, contentMode: .fit)
    }
}
