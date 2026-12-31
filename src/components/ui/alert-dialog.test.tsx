import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogMedia,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

function renderDialog(onAction = vi.fn()) {
    render(
        <AlertDialog>
            <AlertDialogTrigger>Refund</AlertDialogTrigger>
            <AlertDialogContent size="sm" className="custom-content">
                <AlertDialogHeader>
                    <AlertDialogMedia>!</AlertDialogMedia>
                    <AlertDialogTitle>Refund this payment?</AlertDialogTitle>
                    <AlertDialogDescription>
                        The customer gets the money back.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Keep payment</AlertDialogCancel>
                    <AlertDialogAction onClick={onAction}>Refund payment</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>,
    );
    return onAction;
}

describe("AlertDialog", () => {
    it("opens a labelled, described alert dialog from its trigger", async () => {
        const user = userEvent.setup();
        renderDialog();
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Refund" }));

        const dialog = await screen.findByRole("alertdialog", { name: "Refund this payment?" });
        expect(dialog).toHaveAccessibleDescription("The customer gets the money back.");
        expect(dialog).toHaveAttribute("data-slot", "alert-dialog-content");
        expect(dialog).toHaveAttribute("data-size", "sm");
        expect(dialog).toHaveClass("custom-content");
    });

    it("closes from the cancel button and returns focus to the trigger", async () => {
        const user = userEvent.setup();
        renderDialog();
        const trigger = screen.getByRole("button", { name: "Refund" });

        await user.click(trigger);
        await user.click(await screen.findByRole("button", { name: "Keep payment" }));

        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
        expect(trigger).toHaveFocus();
    });

    it("runs the action button's handler", async () => {
        const user = userEvent.setup();
        const onAction = renderDialog();

        await user.click(screen.getByRole("button", { name: "Refund" }));
        await user.click(await screen.findByRole("button", { name: "Refund payment" }));

        expect(onAction).toHaveBeenCalledOnce();
    });
});
