import Capacitor
import StoreKit

/// Apple in-app subscriptions for the web pages shown in the app (see upgrade.html).
/// Purchases are only finished after the server has accepted them, so one that fails to
/// reach the server is offered again by StoreKit.
@objc(IAPPlugin)
public class IAPPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "IAPPlugin"
    public let jsName = "IAP"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getProducts", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "manage", returnType: CAPPluginReturnPromise)
    ]

    @objc func getProducts(_ call: CAPPluginCall) {
        let ids = call.getArray("ids", String.self) ?? []
        Task {
            do {
                let products = try await Product.products(for: ids)
                var list: [[String: Any]] = []
                for p in products.sorted(by: { $0.price < $1.price }) {
                    var item: [String: Any] = ["id": p.id, "title": p.displayName, "description": p.description, "price": p.displayPrice]
                    // The free week, only for someone Apple will really give it to.
                    if let sub = p.subscription, let offer = sub.introductoryOffer, offer.paymentMode == .freeTrial,
                       await sub.isEligibleForIntroOffer {
                        let days: Int
                        switch offer.period.unit {
                        case .day: days = 1
                        case .week: days = 7
                        case .month: days = 30
                        case .year: days = 365
                        @unknown default: days = 1
                        }
                        item["trialDays"] = days * offer.period.value * offer.periodCount
                    }
                    list.append(item)
                }
                call.resolve(["products": list])
            } catch {
                call.reject("Couldn't load plans from the App Store.")
            }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let token = call.getString("appAccountToken").flatMap(UUID.init(uuidString:)) else {
            return call.reject("Missing product or account.")
        }
        Task { @MainActor in
            do {
                guard let product = try await Product.products(for: [id]).first else { return call.reject("That plan isn't available.") }
                switch try await product.purchase(options: [.appAccountToken(token)]) {
                case .success(let result):
                    guard case .verified(let transaction) = result else { return call.reject("Apple couldn't verify that purchase.") }
                    call.resolve(["status": "purchased", "jws": result.jwsRepresentation, "transactionId": String(transaction.id)])
                case .pending:
                    call.resolve(["status": "pending"])
                case .userCancelled:
                    call.resolve(["status": "cancelled"])
                @unknown default:
                    call.resolve(["status": "cancelled"])
                }
            } catch {
                call.reject("The purchase didn't go through.")
            }
        }
    }

    @objc func finish(_ call: CAPPluginCall) {
        let id = call.getString("transactionId") ?? ""
        Task {
            for await result in Transaction.unfinished {
                if case .verified(let transaction) = result, String(transaction.id) == id { await transaction.finish() }
            }
            call.resolve()
        }
    }

    /// Current subscriptions plus anything not yet finished. `sync` asks Apple again, which may
    /// prompt for the Apple ID password, so it's only for the Restore button.
    @objc func restore(_ call: CAPPluginCall) {
        let sync = call.getBool("sync") ?? false
        Task {
            if sync { try? await AppStore.sync() }
            var found: [String: [String: String]] = [:]
            for await result in Transaction.currentEntitlements {
                if case .verified(let t) = result { found[String(t.id)] = ["jws": result.jwsRepresentation, "transactionId": String(t.id)] }
            }
            for await result in Transaction.unfinished {
                if case .verified(let t) = result { found[String(t.id)] = ["jws": result.jwsRepresentation, "transactionId": String(t.id)] }
            }
            call.resolve(["transactions": Array(found.values)])
        }
    }

    @objc func manage(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard let scene = self.bridge?.viewController?.view.window?.windowScene else { return call.reject("Not available.") }
            do {
                try await AppStore.showManageSubscriptions(in: scene)
                call.resolve()
            } catch {
                call.reject("Open Settings, tap your name, then Subscriptions.")
            }
        }
    }
}
