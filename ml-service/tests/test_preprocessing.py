import numpy as np

from src import config
from src.preprocessing import build_preprocessor, clean_data


def test_clean_data_handles_blank_total_charges(synthetic_df):
    X, y = clean_data(synthetic_df)
    assert X["TotalCharges"].isna().sum() == 0
    assert list(X.columns) == config.FEATURE_COLUMNS
    assert set(y.unique()) <= {0, 1}
    assert len(X) == len(y)


def test_preprocessor_outputs_numeric_matrix_without_nans(synthetic_df):
    X, _ = clean_data(synthetic_df)
    out = build_preprocessor().fit_transform(X)
    assert out.shape[0] == len(X)
    assert not np.isnan(out).any()
