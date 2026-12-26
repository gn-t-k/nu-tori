import NuToriCore
import SwiftUI

struct SignInView: View {
    let prompt: SignInDestination.Prompt
    let status: SignInStatus
    let onAppleResult: (AppleSignInResult) -> Void

    var body: some View {
        VStack(spacing: 12) {
            ViewThatFits(in: .vertical) {
                headerAndConsent
                    .frame(maxHeight: .infinity)
                ScrollView {
                    headerAndConsent
                }
            }
            VStack(spacing: 12) {
                // DESIGN.md の「押した操作の応答待ち」はボタンの中に回る印を出すが、Apple のボタンは中身を差し替えられないので、すぐ上に置く
                statusLine
                    // 下に残す欄では送る側より先に縮められるので、文字を大きくしても文を途中で切らない
                    .fixedSize(horizontal: false, vertical: true)
                AppleSignInButton(onResult: onAppleResult)
                    .disabled(status == .signingIn)
            }
            .padding([.horizontal, .bottom])
        }
        .background(Color(.systemGroupedBackground))
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("signIn")
    }

    private var headerAndConsent: some View {
        VStack(spacing: 24) {
            header
                .frame(maxHeight: .infinity)
            SignInConsentCard()
        }
        .padding([.horizontal, .top])
    }

    @ViewBuilder private var statusLine: some View {
        switch status {
        case .ready:
            EmptyView()
        case .signingIn:
            HStack {
                ProgressView()
                Text("サインインしています…")
                    .foregroundStyle(.secondary)
            }
            .font(.footnote)
            .frame(maxWidth: .infinity, alignment: .leading)
        case .failed(let reason):
            Text(failureMessage(for: reason))
                .font(.footnote)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var header: some View {
        VStack(spacing: 8) {
            appMark
            switch prompt {
            case .introduction:
                Text("nu-tori")
                    .font(.headline)
                Text("今日あとどれだけ\n食べていいか、分かる。")
                    .font(.title2.bold())
                    .accessibilityAddTraits(.isHeader)
                lead("食事を写真か文章で送ると、\nカロリーと栄養が出ます。")
            case .signInAgain(hasPendingWrites: false):
                appName
                lead("もう一度サインインしてください。同じ Apple ID で続けると、記録はそのまま戻ります。")
            case .signInAgain(hasPendingWrites: true):
                appName
                lead("もう一度サインインしてください。同じ Apple ID で続けると、記録はそのまま戻り、まだ送っていない記録も送ります。")
            }
        }
        .multilineTextAlignment(.center)
    }

    private var appName: some View {
        Text("nu-tori")
            .font(.title2.bold())
    }

    private func lead(_ text: String) -> some View {
        Text(text)
            .font(.body)
            .foregroundStyle(.secondary)
    }

    private var appMark: some View {
        Image("AppMark")
            .resizable()
            .scaledToFit()
            .foregroundStyle(.white)
            .frame(width: 56, height: 56)
            .background(Color.accentColor, in: RoundedRectangle(cornerRadius: 13))
            .accessibilityHidden(true)
    }

    private func failureMessage(for reason: AccountSession.SignInOutcome.FailureReason) -> String {
        switch reason {
        case .unreachable:
            "インターネットにつながらないため、サインインできませんでした。つながるところで、もう一度押してください。"
        case .other:
            "サインインできませんでした。もう一度押してください。"
        }
    }
}
