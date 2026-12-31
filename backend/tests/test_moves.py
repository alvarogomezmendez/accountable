import pytest


@pytest.fixture
def board(api):
    """New holds A, B, C, D from the top, and Proposal holds X, Y."""
    cards = {}
    for stage, names in {"new": "DCBA", "proposal": "YX"}.items():
        for name in names:
            cards[name] = api.deal(name, stage=stage)
    assert api.column("new") == list("ABCD")
    return cards


@pytest.mark.parametrize(
    ("card", "before", "result"),
    [
        ("C", "A", "CABD"),
        ("D", "B", "ADBC"),
        ("A", "D", "BCAD"),
        ("A", None, "BCDA"),
        ("B", "C", "ABCD"),
        ("D", None, "ABCD"),
    ],
)
def test_moving_up_and_down_a_column(api, board, card, before, result):
    api.move(board[card], "new", before and board[before])
    assert api.column("new") == list(result)


@pytest.mark.parametrize(("before", "result"), [("X", "BXY"), ("Y", "XBY"), (None, "XYB")])
def test_moving_to_the_top_middle_and_end_of_another_column(api, board, before, result):
    moved = api.move(board["B"], "proposal", before and board[before])
    assert moved["stage"] == "proposal"
    assert moved["position"] == result.index("B")
    assert api.column("proposal") == list(result)
    assert api.column("new") == list("ACD")


def test_moving_to_an_empty_column(api, board):
    api.move(board["A"], "lost")
    assert api.column("lost") == ["A"]
    assert api.column("new") == list("BCD")


def test_a_move_within_a_column_changes_nothing_else(api, board):
    path = f"/deals/{board['A']['id']}"
    before = api.patch(path, probability=33, close_date="2026-08-01")
    api.move(board["A"], "new", board["C"])
    after = api.get(path)
    assert {key: after[key] for key in before} == {**before, "position": 1}
    assert api.get(f"{path}/timeline") == []


def test_a_new_deal_goes_to_the_top(api, board):
    api.deal("Newest")
    assert api.column("new") == ["Newest", *"ABCD"]


def test_a_stage_changed_in_the_form_goes_to_the_top(api, board):
    api.patch(f"/deals/{board['C']['id']}", stage="proposal")
    assert api.column("proposal") == list("CXY")
    assert api.column("new") == list("ABD")


def test_a_move_before_a_card_that_has_left_is_refused(api, board):
    api.move(board["X"], "won")
    for before in (board["X"], board["A"], {"id": 999}):
        error = api.move(board["A"], "proposal", before, status=422)
        assert error["message"] == "The board has changed since you opened it. Try the move again."
    assert api.column("proposal") == ["Y"]
    assert api.column("new") == list("ABCD")


def test_moving_an_unknown_deal(api):
    api.move({"id": 999}, "won", status=404)


def test_deleting_a_deal_closes_the_gap(api, board):
    api.delete(f"/deals/{board['B']['id']}")
    assert api.column("new") == list("ACD")
